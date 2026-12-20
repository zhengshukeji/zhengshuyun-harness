/** 桌面品牌构建配置。 */
export const desktopBrand: Readonly<{
  id: string
  releaseAppId: string
  name: string
  englishName: string
  protocol: string
  homeDirectoryName: string
  windowsPackageName: string
  windowsInstallerGuid: string
  windowsCommandOwnerKey: string
  downloadUrl: string | undefined
  bundles: readonly { readonly packageName: string; readonly directory: string }[]
  icon: string
  windowsIcon: string
}>

/** 手动下载安装使用的版本清单文件名。 */
export const desktopVersionMetadataFilename: 'version.json'

/** @param target - 桌面发布目标。 @returns 整数云的稳定更新源及独立缓存目录。 */
export function resolveZhengshuyunUpdateFeed(target: 'mac-arm64' | 'mac-x64' | 'win-x64'): {
  readonly publicUrl: string
  readonly channel: 'stable'
  readonly updaterCacheDirName: string
}

/** @param env - 构建环境。 @returns 已选择的品牌，未设置时返回 undefined。 */
export function resolveDesktopBrand(env: NodeJS.ProcessEnv): typeof desktopBrand | undefined

/** @returns 从当前源码构建的整数云客户端入口路径。 */
export function buildDesktopBrandClient(): string

/** 构建客户端。@param manifest - 需要解析整数云插件的桌面 CLI 清单。 @returns 含品牌插件依赖的清单。 */
export function withDesktopBrandDependency<T extends { readonly dependencies?: Readonly<Record<string, string>> }>(manifest: T): T

/**
 * @param modules - 桌面运行时的 node_modules 目录。
 * @param target - 目标平台和架构。
 */
export function stageDesktopBrand(modules: string, target: { platform: string; arch: 'arm64' | 'x64' }): void
