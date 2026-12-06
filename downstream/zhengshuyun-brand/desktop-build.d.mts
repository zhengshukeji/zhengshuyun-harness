/** macOS 品牌构建配置。 */
export const desktopBrand: Readonly<{
  id: string
  name: string
  protocol: string
  downloadUrl: string | undefined
  packageName: string
  directory: string
  icon: string
}>

/** @param env - 构建环境。 @returns 已选择的品牌，未设置时返回 undefined。 */
export function resolveDesktopBrand(env: NodeJS.ProcessEnv): typeof desktopBrand | undefined

/** @param manifest - 需要解析整数云插件的桌面 CLI 清单。 @returns 含品牌插件依赖的清单。 */
export function withDesktopBrandDependency<T extends { readonly dependencies?: Readonly<Record<string, string>> }>(manifest: T): T

/** @param modules - 桌面运行时的 node_modules 目录。 */
export function stageDesktopBrand(modules: string): void
