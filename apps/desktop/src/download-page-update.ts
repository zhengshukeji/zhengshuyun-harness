/** 读取仅用于手动下载安装的版本清单。 */

import { gt, valid } from 'semver'

/**
 * @param url 打包配置提供的版本清单地址。
 * @param currentVersion 当前安装的桌面端版本。
 * @param signal 退出应用等操作取消进行中的检查。
 * @returns 可在官网下载的新版版本号，当前版本已是最新时返回 undefined。
 */
export async function readNewerDownloadVersion(
  url: string,
  currentVersion: string,
  signal: AbortSignal,
): Promise<string | undefined> {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]), redirect: 'error' })
  if (!response.ok) throw new Error(`desktop update: version manifest returned HTTP ${response.status}`)
  const metadata: unknown = await response.json()
  const version = typeof metadata === 'object' && metadata !== null && 'version' in metadata && typeof metadata.version === 'string'
    ? valid(metadata.version) : null
  if (version === null) throw new Error('desktop update: version manifest has an invalid version')
  return !version.includes('-') && gt(version, currentVersion) ? version : undefined
}
