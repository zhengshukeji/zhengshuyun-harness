/** 整数云独立发布的稳定版更新。下载地址和已验证的清单只保留在主进程。 */
import { HarnessError } from '@deepseek-ai/dsh-error'
import { execFile } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { constants, copyFile, link, lstat, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'
import type { AppUpdater, UpdateInfo } from 'electron-updater'
import { installerDigest, verifyRelease, type ReleaseManifest, type ReleaseTarget } from './release-manifest.ts'

const runFile = promisify(execFile)

function invalid(cause?: unknown): HarnessError {
  return new HarnessError('ERR_UPDATER_INVALID_SIGNATURE', 'ERR_UPDATER_INVALID_SIGNATURE', { cause })
}

/** 已验签清单与实际安装文件的绑定，覆盖下载缓存和用户延后安装。 */
export class SignedDesktopFeed {
  private release?: ReleaseManifest
  private path: string | undefined
  private readonly target: ReleaseTarget
  readonly base: string

  /**
   * @param versionUrl - 打包时写入的架构专属清单地址。
   * @param platform - 当前运行平台。
   * @param arch - 当前运行架构。
   */
  constructor(versionUrl: string, platform = process.platform, arch = process.arch) {
    if (platform === 'win32' && arch === 'x64') this.target = 'win-x64'
    else if (platform === 'darwin' && arch === 'arm64') this.target = 'mac-arm64'
    else if (platform === 'darwin' && arch === 'x64') this.target = 'mac-x64'
    else throw invalid()
    this.base = new URL('./', versionUrl).href
    if (!this.base.startsWith('https://') || versionUrl !== `${this.base}version.json`
      || !this.base.endsWith(`/${this.target}/`)) throw invalid()
  }

  get dmg(): boolean { return this.target !== 'win-x64' }

  /** @returns 供检查版本和下载使用的完整安装包信息。 */
  async latest(): Promise<UpdateInfo> {
    const response = await fetch(new URL('version.json', this.base), {
      signal: AbortSignal.timeout(10_000), cache: 'no-store', redirect: 'error',
    })
    if (response.status !== 200) throw new HarnessError(`HTTP ${response.status}`, 'UPDATE_CHECK_FAILED')
    const release = verifyRelease(await response.json(), this.target)
    if (!release) throw invalid()
    this.release = release
    this.path = undefined
    const { version, filename, size, sha512 } = release
    return { version, files: [{ url: filename, size, sha512 }], path: filename, sha512, releaseDate: '' }
  }

  /**
   * @param version - 协调器当前目标。
   * @returns 用于展示的纯文本和总字节数，不暴露文件位置。
   */
  details(version?: string): { releaseNotes: readonly string[]; size: number; id: string } | undefined {
    if (this.release && this.release.version === version) {
      return { releaseNotes: this.release.releaseNotes, size: this.release.size, id: this.release.signature }
    }
    return undefined
  }

  /**
   * @param updater - 即将交给 NSIS 的实际更新器。
   * @param version - 用户确认的目标版本。
   * @param downloaded - 首次下载或缓存命中的文件，再次校验时复用原路径。
   * @returns 本次校验过的安装文件。
   */
  async verify(updater: AppUpdater, version: string, downloaded = this.path): Promise<string> {
    const release = this.release
    if (!release || version !== release.version || !downloaded) throw invalid()
    const path = downloaded
    try {
      if (!this.dmg) {
        // 6.x 允许从缓存元数据恢复文件名，只接受当前更新器私有目录中的目标文件。
        const owner = updater as object as { downloadedUpdateHelper?: { cacheDirForPendingUpdate: string } }
        const directory = owner.downloadedUpdateHelper?.cacheDirForPendingUpdate
        if (!directory || path !== join(directory, release.filename) || !(await lstat(directory)).isDirectory()) throw invalid()
      }
      const stat = await lstat(path)
      if (!stat.isFile() || stat.size !== release.size) throw invalid()
      const digest = await installerDigest(path)
      if (digest.size !== release.size || digest.sha512 !== release.sha512) throw invalid()
      // electron-updater 6.x 的受保护属性是实际传给 NSIS 的路径。
      if (!this.dmg && (!('installerPath' in updater) || updater.installerPath !== path)) throw invalid()
      const checked = await lstat(path)
      if (checked.ino !== stat.ino || checked.ctimeMs !== stat.ctimeMs || !checked.isFile()) throw invalid()
      if (process.platform === 'win32' && !this.dmg && !this.path) {
        // 保留原下载器使用的互联网来源标记，不改变系统的信任设置。
        await writeFile(`${path}:Zone.Identifier`, `[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=${this.base}${release.filename}\r\n`)
      }
      this.path = path
      return path
    } catch (cause) {
      this.path = undefined
      throw invalid(cause)
    }
  }

  /**
   * @param directory - 系统下载目录。
   * @param cancel - 本次下载取消信号。
   * @param progress - 已接收比例。
   * @returns 带系统隔离标记的 DMG 文件。保留用户已有同名文件。
   */
  async downloadDmg(directory: string, cancel: AbortSignal, progress: (percent: number) => void): Promise<string> {
    const release = this.release
    if (!this.dmg || !release) throw invalid()
    const { filename, size } = release
    await mkdir(directory, { recursive: true })
    const stage = await mkdtemp(join(directory, '.zhengshuyun-update-'))
    const partial = join(stage, 'installer.part')
    const deadline = new AbortController()
    const timer = setTimeout(() => { deadline.abort() }, 30_000).unref()
    const signal = AbortSignal.any([cancel, deadline.signal])
    try {
      const response = await fetch(new URL(filename, this.base), {
        signal, redirect: 'error', cache: 'no-store', headers: { 'accept-encoding': 'identity' },
      })
      if (response.status !== 200 || !response.body || response.headers.has('content-range')
        || response.headers.get('content-length') !== String(size)
        || response.headers.get('content-disposition') !== `attachment; filename="${filename}"`) {
        await response.body?.cancel()
        throw invalid()
      }
      let received = 0
      let lastPercent = 0
      const meter = new Transform({
        transform(chunk: Buffer, _encoding, done) {
          received += chunk.length
          if (received > size) { done(invalid()); return }
          timer.refresh()
          const percent = Math.floor(received * 100 / size)
          if (percent !== lastPercent) {
            lastPercent = percent
            progress(percent)
          }
          done(null, chunk)
        },
      })
      await pipeline(response.body, meter, createWriteStream(partial, { flags: 'wx' }), { signal })
      clearTimeout(timer)
      if (received !== size || (await installerDigest(partial)).sha512 !== release.sha512) throw invalid()
      const time = Math.floor(Date.now() / 1000).toString(16)
      const mark = async (file: string): Promise<void> => {
        await runFile('/usr/bin/xattr', ['-w', 'com.apple.quarantine', `0081;${time};整数云;`, file],
          { env: {}, signal, timeout: 10_000 })
      }
      await mark(partial)
      for (let index = 0; ; index++) {
        signal.throwIfAborted()
        const path = join(directory, index === 0 ? filename : `${filename.slice(0, -4)} (${index}).dmg`)
        try {
          try {
            await link(partial, path)
          } catch (error) {
            if (!(error instanceof Error && 'code' in error && typeof error.code === 'string'
              && ['EXDEV', 'ENOTSUP', 'EOPNOTSUPP', 'EPERM'].includes(error.code))) throw error
            await copyFile(partial, path, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE)
            try {
              await mark(path)
            } catch (cause) {
              await rm(path)
              throw cause
            }
          }
          return path
        } catch (error) {
          if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error
        }
      }
    } finally {
      clearTimeout(timer)
      await rm(stage, { recursive: true, force: true, maxRetries: 2 })
    }
  }
}
