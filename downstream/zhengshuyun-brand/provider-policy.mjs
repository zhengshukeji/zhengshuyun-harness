/** 停用旧版内置的整数云手填 Key 提供商。 */
import { retiredManualProvider } from './models.mjs'

/** @param ctx - 加载模型提供商配置的 Host 插件上下文。 */
export function apply(ctx) {
  function omitRetiredProvider(fiber, next) {
    const config = next()
    if (fiber.entry?.options.id !== 'llm-pi-ai' || config?.providers?.[retiredManualProvider] === undefined) return config
    const providers = { ...config.providers }
    delete providers[retiredManualProvider]
    return { ...config, providers }
  }

  // 启动读取和后续设置校验都要排除旧路由，保留磁盘上的配置和凭据。
  ctx.on('internal/config', omitRetiredProvider)
  ctx.provide('zhengshuyunProviderPolicy', true)
  ctx.inject(['piAiProviders'], scope => {
    scope.on('internal/config', omitRetiredProvider)
  })
}
