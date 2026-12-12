/** 下载、取消和提交官网安装包都由桌面 Host 管理。 */
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { constants, createWriteStream } from 'node:fs'
import { copyFile, link, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'
import { appName } from './identity.mjs'

const runFile = promisify(execFile)
const idleTimeoutMs = 30_000
const shellTimeoutMs = 10_000

async function downloadsDirectory(signal) {
  if (process.platform === 'darwin') return join(homedir(), 'Downloads')
  const root = process.env.SystemRoot
  if (root === undefined || !isAbsolute(root)) throw new Error('无法定位 Windows 系统目录')
  const powershell = join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const command = [
    '$ErrorActionPreference = "Stop"',
    '[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)',
    "(New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path",
  ].join('; ')
  const result = await runFile(powershell, ['-NoProfile', '-NonInteractive', '-Command', command], {
    signal, timeout: shellTimeoutMs, windowsHide: true,
  })
  const directory = result.stdout.trim()
  if (!isAbsolute(directory)) throw new Error('无法定位 Windows 的下载文件夹')
  return directory
}

async function markInternetDownload(path, url, signal) {
  // 保留浏览器下载时由操作系统识别的互联网来源标记。
  if (process.platform === 'win32') {
    await writeFile(`${path}:Zone.Identifier`, `[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=${url}\r\n`, { signal })
  } else {
    const time = Math.floor(Date.now() / 1000).toString(16)
    await runFile('/usr/bin/xattr', ['-w', 'com.apple.quarantine', `0081;${time};${appName};`, path], {
      signal, timeout: shellTimeoutMs,
    })
  }
}

async function publishInstaller(directory, staged, stem, extension, url) {
  for (let index = 0; ; index++) {
    const suffix = index === 0 ? '' : ` (${index})`
    const path = join(directory, `${stem}${suffix}.${extension}`)
    try {
      try {
        await link(staged, path)
      } catch (error) {
        // 下载目录可能已重定向到不支持硬链接的文件系统。
        if (!['EXDEV', 'ENOTSUP', 'EOPNOTSUPP', 'EPERM'].includes(error.code)) throw error
        await copyFile(staged, path, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE)
        try {
          await markInternetDownload(path, url, AbortSignal.timeout(shellTimeoutMs))
        } catch (error) {
          await rm(path)
          throw error
        }
      }
      return path
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
  }
}

/**
 * @param {object} options - 当前平台的固定官方下载地址及诊断出口。
 * @param {string} options.target - 官方后台上的桌面构建目标。
 * @param {string} options.extension - 当前目标的安装包扩展名。
 * @param {string} options.base - 当前目标的官方安装包目录。
 * @param {Function} options.latestVersion - 从官网重新确认可下载的版本号。
 * @param {Function} options.report - 记录下载或清理错误。
 * @returns 单个安装包下载的控制与状态。
 */
export function createDesktopInstallerDownload({ target, extension, base, latestVersion, report }) {
  let state = null
  let active
  let disposed = false

  async function transfer(controller, id, version) {
    const deadline = new AbortController()
    const timer = setTimeout(() => deadline.abort(new Error('下载安装包超时')), idleTimeoutMs).unref()
    const signal = AbortSignal.any([controller.signal, deadline.signal])
    let source
    let stage
    let path
    let failure
    let obsolete = false
    let cleanupFailed = false
    try {
      if (await latestVersion(signal) !== version) {
        obsolete = true
        throw new Error('官网安装包版本已变更，请重新检查更新')
      }
      const stem = `zhengshuyun-harness-${version}-${target}-unsigned`
      const url = `${base}${stem}.${extension}`
      const directory = await downloadsDirectory(signal)
      const response = await fetch(url, {
        signal, redirect: 'error', cache: 'no-store', headers: { 'accept-encoding': 'identity' },
      })
      source = response.body
      if (response.status !== 200 || response.headers.has('content-range') || source === null) {
        throw new Error(`未收到完整安装包（HTTP ${response.status}）`)
      }
      if (response.headers.get('content-disposition') !== `attachment; filename="${stem}.${extension}"`) {
        obsolete = true
        throw new Error('官网安装包版本已变更，请重新检查更新')
      }
      const size = Number(response.headers.get('content-length'))
      if (!Number.isSafeInteger(size) || size <= 0) throw new Error('安装包大小无效')
      const total = size
      await mkdir(directory, { recursive: true })
      stage = await mkdtemp(join(directory, '.zhengshuyun-update-'))
      const partial = join(stage, 'installer.part')
      let received = 0
      if (state.phase === 'downloading') state = { ...state, total }
      const meter = new Transform({
        transform(chunk, _encoding, done) {
          received += chunk.length
          if (received > total) return done(new Error('安装包大小与响应不符'))
          timer.refresh()
          if (state.phase === 'downloading') state = { ...state, received }
          done(null, chunk)
        },
      })
      await pipeline(source, meter, createWriteStream(partial, { flags: 'wx' }), { signal })
      if (received !== total) throw new Error('安装包下载不完整')
      await markInternetDownload(partial, url, signal)
      signal.throwIfAborted()
      state = { id, version, phase: 'saving', received, total }
      path = await publishInstaller(directory, partial, stem, extension, url)
    } catch (error) {
      failure = deadline.signal.aborted ? deadline.signal.reason : error
    } finally {
      clearTimeout(timer)
      if (source !== undefined && source !== null && !source.locked) {
        await source.cancel().catch(error => {
          if (!signal.aborted) report(error)
        })
      }
      if (stage !== undefined) {
        try {
          await rm(stage, { recursive: true, force: true, maxRetries: 2 })
        } catch (error) {
          cleanupFailed = true
          report(error)
        }
      }
    }
    if (path !== undefined) state = { id, version, phase: 'saved', path }
    else if (controller.signal.aborted && !cleanupFailed) state = { id, version, phase: 'cancelled' }
    else {
      state = { id, version, phase: 'download-failed', obsolete }
      if (failure !== undefined) report(failure)
    }
    active = undefined
  }

  return {
    status: () => state,
    start(version) {
      if (disposed) return null
      if (active !== undefined) return state
      const id = randomUUID()
      const controller = new AbortController()
      state = { id, version, phase: 'downloading', received: 0, total: null }
      active = { controller, done: transfer(controller, id, version) }
      return state
    },
    cancel(id) {
      if (state?.id === id && state.phase === 'downloading') {
        state = { ...state, phase: 'cancelling' }
        active.controller.abort()
      }
      return state
    },
    async dispose() {
      disposed = true
      if (active === undefined) return
      active.controller.abort()
      await active.done
    },
  }
}
