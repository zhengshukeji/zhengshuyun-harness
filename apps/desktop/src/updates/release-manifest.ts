/** 发布任务和桌面主进程共用的整数云更新清单格式。只依赖 Node 内置模块。 */
import { createHash, verify } from 'node:crypto'
import { open } from 'node:fs/promises'

const publicKey = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAEC3QVnqj5oKFwAvnXbAHulMLpZwWGopgQX5xZq6c0IE=
-----END PUBLIC KEY-----`

export type ReleaseTarget = 'win-x64' | 'mac-arm64' | 'mac-x64'

export interface ReleaseManifest {
  readonly version: string
  readonly platform: 'win32' | 'darwin'
  readonly arch: 'x64' | 'arm64'
  readonly filename: string
  readonly size: number
  readonly sha512: string
  readonly releaseNotes: readonly string[]
  readonly signature: string
}

/**
 * @param release - 待签名或待校验的清单。
 * @returns 固定字段顺序，避免 JSON 对象序列化差异影响验签。
 */
export function releasePayload(release: Omit<ReleaseManifest, 'signature'>): Buffer {
  const { version, platform, arch, filename, size, sha512, releaseNotes } = release
  return Buffer.from(JSON.stringify(['zhengshuyun-harness/v1', version, platform, arch, filename, size, sha512, releaseNotes]))
}

/**
 * @param input - OSS 返回的 JSON。
 * @param target - 当前客户端的构建目标。
 * @param key - 发布公钥，生产调用使用内置值。
 * @returns 只返回已验签的字段，绝不向更新器转发其他下载选项。
 */
export function verifyRelease(input: unknown, target: ReleaseTarget, key = publicKey): ReleaseManifest | undefined {
  if (!input || typeof input !== 'object') return
  const { version, platform, arch, filename, size, sha512, releaseNotes, signature } = input as Record<string, unknown>
  const windows = target === 'win-x64'
  const expectedPlatform = windows ? 'win32' : 'darwin'
  const expectedArch = target === 'mac-arm64' ? 'arm64' : 'x64'
  if (typeof version !== 'string' || !/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u.test(version)
    || platform !== expectedPlatform || arch !== expectedArch
    || filename !== `zhengshuyun-harness-${version}-${target}-unsigned.${windows ? 'exe' : 'dmg'}`
    || typeof size !== 'number' || !Number.isSafeInteger(size) || size <= 0
    || typeof sha512 !== 'string' || !/^[A-Za-z0-9+/]{86}==$/u.test(sha512)
    || !Array.isArray(releaseNotes) || !releaseNotes.every((note: unknown) => typeof note === 'string')
    || typeof signature !== 'string' || !/^[A-Za-z0-9+/]{86}==$/u.test(signature)) return
  const release: ReleaseManifest = {
    version, platform: expectedPlatform, arch: expectedArch, filename, size, sha512, releaseNotes, signature,
  }
  const decoded = Buffer.from(signature, 'base64')
  if (decoded.toString('base64') === signature && verify(null, releasePayload(release), key, decoded)) return release
}

/**
 * @param path - 本机安装包路径。
 * @returns 从同一文件描述符读取的长度和 electron-updater 所需的 Base64 摘要。
 */
export async function installerDigest(path: string): Promise<{ size: number; sha512: string }> {
  const file = await open(path, 'r')
  try {
    const hash = createHash('sha512')
    let size = 0
    const buffer = Buffer.allocUnsafe(1024 * 1024)
    for (;;) {
      const { bytesRead } = await file.read(buffer)
      if (bytesRead === 0) break
      hash.update(buffer.subarray(0, bytesRead))
      size += bytesRead
    }
    return { size, sha512: hash.digest('base64') }
  } finally {
    await file.close()
  }
}
