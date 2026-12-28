/** 桌面品牌构建配置。 */
import type { InstallerLocale } from '../../apps/desktop/scripts/installer-locales.mjs'

export const desktopBrand: Readonly<{
  id: string
  releaseAppId: string
  name: string
  computerUse: Readonly<Record<'release' | 'dev', string>>
  protocol: string
  homeDirectoryName: string
  windowsPackageName: string
  windowsInstallerGuid: string
  windowsCommandOwnerKey: string
  bundles: readonly { readonly packageName: string; readonly directory: string }[]
  icon: string
  windowsIcon: string
}>

/** @param text 内置产品文案。 @returns 替换产品名后的文案。 */
export function desktopProductText(text: string): string

/** @param target - 桌面发布目标。 @returns 整数云的稳定更新源及独立缓存目录。 */
export function resolveZhengshuyunUpdateFeed(target: 'mac-arm64' | 'mac-x64' | 'win-x64' | 'win-arm64'): {
  readonly publicUrl: string
  readonly channel: 'stable'
  readonly updaterCacheDirName: string
}

/** @param env - 构建环境。 @returns 已选择的品牌，未设置时返回 undefined。 */
export function resolveDesktopBrand(env: NodeJS.ProcessEnv): typeof desktopBrand | undefined

/** @param env - 构建环境。 @param variant - 安装版或源码开发版。 @returns 签名前应用的品牌参数。 */
export function macosComputerUseArgs(env: NodeJS.ProcessEnv, variant: 'release' | 'dev'): string[]

/**
 * @param locales - 已通过校验的安装器语言包。
 * @param brand - 本次构建选用的品牌。
 * @returns 供上游生成 NSIS 文件的安装器文案。
 */
export function withInstallerBrand(locales: InstallerLocale[], brand: typeof desktopBrand | undefined): InstallerLocale[]

/** @returns 从当前源码构建的整数云客户端入口路径。 */
export function buildDesktopBrandClient(): string

/** 构建客户端。@param manifest - 需要解析整数云插件的桌面 CLI 清单。 @returns 含品牌插件依赖的清单。 */
export function withDesktopBrandDependency<T extends { readonly dependencies?: Readonly<Record<string, string>> }>(manifest: T): T

/**
 * @param modules - 桌面运行时的 node_modules 目录。
 * @param target - 目标平台和架构。
 */
export function stageDesktopBrand(modules: string, target: { platform: string; arch: 'arm64' | 'x64' }): void
