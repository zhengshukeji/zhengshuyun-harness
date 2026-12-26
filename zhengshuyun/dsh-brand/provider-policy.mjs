/** 管理桌面托管提供商和聊天模式可用的网页工具。 */
import { isDeepStrictEqual } from 'node:util'
import { isDesktopProvider, retiredProviders } from './models.mjs'

/** @param ctx - 加载模型提供商配置的 Host 插件上下文。 */
export function apply(ctx) {
  ctx.provide('zhengshuyunProviderPolicy', true)
  if (process.env.ELECTRON_RUN_AS_NODE !== '1' || !process.connected) return

  // 只扩展已有的网页抓取权限，保留用户对聊天模式的其他修改。
  ctx.on('internal/config', (fiber, next) => {
    const config = next()
    if (fiber.entry?.options.id !== 'preset-chat' || config?.id !== 'chat' || !Array.isArray(config.plugins)) return config
    const plugins = config.plugins.map(row => {
      const allow = row?.config?.allow
      if (row?.name !== '@deepseek-ai/dsh-tool-registry-native' || !Array.isArray(allow)
        || !allow.includes('web_fetch') || allow.includes('web_fetch_local')) return row
      return { ...row, config: { ...row.config, allow: [...allow, 'web_fetch_local'] } }
    })
    return { ...config, plugins }
  })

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
