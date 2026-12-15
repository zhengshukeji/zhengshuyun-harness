/** 为尚未配置签名更新源的桌面端查询整数云安装包版本。 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { gt, valid } from 'semver'
import { createDesktopInstallerDownload } from './desktop-update-download.mjs'
import { desktopReleaseRoot, desktopVersionMetadataFilename } from './identity.mjs'

const targets = {
  'darwin-arm64': ['mac-arm64', 'dmg'],
  'darwin-x64': ['mac-x64', 'dmg'],
  'win32-x64': ['win-x64', 'exe'],
}
const checkTimeoutMs = 10_000
const noStore = { 'cache-control': 'no-store' }

/**
 * @param ctx - 桌面 Host 的插件上下文。
 * @param {string} installedVersion - 桌面外壳传入的安装版本。
 * @returns {boolean} 当前桌面端是否可从工作区查询官网安装包。
 */
export function registerDesktopUpdateCheck(ctx, installedVersion) {
  const platform = targets[`${process.platform}-${process.arch}`]
  // 已配置更新源的包由桌面外壳检查和安装签名更新。
  if (platform === undefined || !valid(installedVersion) || typeof process.resourcesPath !== 'string'
    || existsSync(join(process.resourcesPath, 'app-update.yml'))) return false

  const [target, extension] = platform
  const base = `${desktopReleaseRoot}${target}/`
  const versionUrl = `${base}${desktopVersionMetadataFilename}`
  async function latestRelease(signal) {
    const response = await fetch(versionUrl, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(checkTimeoutMs)]),
      redirect: 'error', cache: 'no-store',
    })
    if (response.status !== 200) throw new Error(`版本清单返回 HTTP ${response.status}`)
    const manifest = await response.json()
    const version = valid(manifest?.version)
    if (version === null) throw new Error('版本清单缺少有效的版本号')
    if (version.includes('-') || !gt(version, installedVersion)) return null
    const releaseNotes = Array.isArray(manifest.releaseNotes)
      ? manifest.releaseNotes.filter(note => typeof note === 'string' && note.trim() !== '')
      : []
    return { version, releaseNotes }
  }
  ctx.effect(() => ctx.connection.fetch.register({
    path: '/api/zhengshuyun/desktop-update',
    methods: ['GET'],
    requestBody: 'buffered',
    async fetch(request) {
      try {
        return Response.json(await latestRelease(request.signal), { headers: noStore })
      } catch (error) {
        if (!request.signal.aborted) ctx.logger.warn('整数云检查更新失败：%s', error instanceof Error ? error.message : String(error))
        return new Response(null, { status: 502, headers: noStore })
      }
    },
  }))
  ctx.effect(() => {
    const download = createDesktopInstallerDownload({
      target, extension, base,
      latestVersion: async signal => (await latestRelease(signal))?.version,
      report: error => ctx.logger.warn('整数云安装包下载失败：%s', error instanceof Error ? error.message : String(error)),
    })
    const unregister = ctx.connection.fetch.register({
      path: '/api/zhengshuyun/desktop-update-download',
      methods: ['GET', 'POST'],
      requestBody: 'buffered',
      async fetch(request) {
        if (request.method === 'GET') return Response.json(download.status(), { headers: noStore })
        const input = await request.json().catch(() => null)
        if (input?.action === 'cancel' && typeof input.id === 'string') {
          return Response.json(download.cancel(input.id), { headers: noStore })
        }
        const version = valid(input?.version)
        if (input?.action !== 'start' || version === null || version.includes('-') || !gt(version, installedVersion)) {
          return new Response(null, { status: 400, headers: noStore })
        }
        return Response.json(download.start(version), { headers: noStore })
      },
    })
    return async () => { await Promise.all([unregister(), download.dispose()]) }
  })
  return true
}
