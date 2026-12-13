/** 隔离桌面托管提供商和已停用的内置路由。 */
import { isDeepStrictEqual } from 'node:util'
import { isDesktopProvider, retiredProviders } from './models.mjs'

/** @param ctx - 加载模型提供商配置的 Host 插件上下文。 */
export function apply(ctx) {
  ctx.provide('zhengshuyunProviderPolicy', true)
  if (process.env.ELECTRON_RUN_AS_NODE !== '1' || !process.connected) return

  function guardProviderNames(fiber, next) {
    const config = next()
    if (fiber.entry?.options.id !== 'llm-pi-ai' || !config?.providers) return config
    let providers
    for (const [id, profile] of Object.entries(config.providers)) {
      if (!isDesktopProvider(id) && !retiredProviders.has(id)) continue
      // 启动时跳过旧冲突项，保留磁盘配置供更名或删除。编辑其他提供商时允许原项不变。
      if (!isDeepStrictEqual(profile, fiber.rawConfig?.providers?.[id])) {
        throw new Error(`“${id}”是桌面端保留的提供商名称，请换一个名称`)
      }
      providers ??= { ...config.providers }
      delete providers[id]
    }
    return providers ? { ...config, providers } : config
  }

  ctx.on('internal/config', guardProviderNames)
  ctx.inject(['piAiProviders'], scope => {
    scope.on('internal/config', guardProviderNames)
  })
}
