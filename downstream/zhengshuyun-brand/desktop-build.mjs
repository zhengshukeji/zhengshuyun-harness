/** 整数云桌面构建使用的品牌配置。 */
import { fileURLToPath } from 'node:url'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { appDownloadUrl, appName, appProtocol } from './identity.mjs'

export const desktopBrand = Object.freeze({
  id: 'zhengshuyun',
  name: appName,
  englishName: 'Integer Cloud',
  protocol: appProtocol,
  homeDirectoryName: '.zhengshuyun-harness',
  windowsPackageName: appProtocol,
  windowsCommandOwnerKey: 'Software\\ZhengshuyunHarness\\Command',
  downloadUrl: appDownloadUrl,
  packageName: '@zhengshuyun/dsh-brand',
  directory: fileURLToPath(new URL('./', import.meta.url)),
  icon: fileURLToPath(new URL('./macos/dock.icns', import.meta.url)),
  windowsIcon: fileURLToPath(new URL('./windows/icon.png', import.meta.url)),
})

/** 手动下载安装使用的版本清单文件名。 */
export const desktopVersionMetadataFilename = 'version.json'

/** @param {'mac-arm64' | 'mac-x64' | 'win-x64'} target 桌面发布目标。 @returns {{ publicUrl: string, channel: 'stable', updaterCacheDirName: string }} 整数云的稳定更新源及独立缓存目录。 */
export function resolveZhengshuyunUpdateFeed(target) {
  return {
    publicUrl: `https://assets.zhengshuyun.com/zhengshuyun-harness/${target}/`,
    channel: 'stable',
    updaterCacheDirName: 'zhengshuyun-harness-updater',
  }
}

/** @param {NodeJS.ProcessEnv} env 构建环境。 @returns {typeof desktopBrand | undefined} 已选择的品牌。 */
export function resolveDesktopBrand(env) {
  const name = env.DSH_DESKTOP_BRAND
  if (name === undefined) return undefined
  if (name !== desktopBrand.id) throw new Error(`desktop package: unknown DSH_DESKTOP_BRAND ${name}`)
  if (desktopBrand.downloadUrl !== undefined) {
    const url = URL.parse(desktopBrand.downloadUrl)
    if (url?.protocol !== 'https:' || url.username || url.password) throw new Error('desktop package: 整数云下载页必须是 HTTPS URL')
  }
  return desktopBrand
}

/** @param {{ dependencies?: Record<string, string> }} manifest 需要解析整数云插件的桌面 CLI 清单。 */
export function withDesktopBrandDependency(manifest) {
  const { directory, packageName } = desktopBrand
  const { version } = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'))
  return { ...manifest, dependencies: { ...manifest.dependencies, [packageName]: version } }
}

/** @param {string} modules 桌面运行时的 node_modules 目录。 */
export function stageDesktopBrand(modules) {
  const { directory, packageName } = desktopBrand
  const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'))
  for (const file of ['package.json', ...manifest.files]) {
    const target = join(modules, packageName, file)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join(directory, file), target)
  }
  const cliManifest = join(modules, '@deepseek-ai', 'dsh', 'package.json')
  const configured = withDesktopBrandDependency(JSON.parse(readFileSync(cliManifest, 'utf8')))
  writeFileSync(cliManifest, `${JSON.stringify(configured, undefined, 2)}\n`)
}
