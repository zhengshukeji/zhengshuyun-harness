/** 在原生提供商列表中提供手填整数云 API Key 的入口。 */
import { defaultModelId } from './models.mjs'

const provider = 'zhengshuyun-manual'
const settingsNs = 'llm-pi-ai'
const baseURL = 'https://zhengshuyun.com/v1'

/** @param ctx - 使用上游模型设置和凭据库的 Host 插件上下文。 */
export function apply(ctx) {
  function withDefaults(fiber, next) {
    const config = next()
    if (fiber.entry?.options.id !== settingsNs) return config
    const profile = config?.providers?.[provider]
    if (profile === undefined) return config
    if (!profile.apiKeyEnv) throw new Error('请填写整数云 API Key')
    const endpoint = URL.parse(profile.baseURL ?? baseURL)?.href
    const usesDefaultGateway = endpoint === baseURL || endpoint === `${baseURL}/`
    return {
      ...config,
      providers: {
        ...config.providers,
        [provider]: {
          displayName: '整数云（API Key）',
          api: 'openai-completions',
          baseURL,
          models: [{ id: defaultModelId }],
          ...(usesDefaultGateway ? { reasoning: 'highest' } : {}),
          ...profile,
        },
      },
    }
  }

  // 启动时解析已保存的配置。适配器加载后，还需要在它校验新配置前补齐默认值。
  ctx.on('internal/config', withDefaults)
  ctx.provide('zhengshuyunManualProvider', true)
  ctx.inject(['llm', 'piAiProviders'], (scope) => {
    scope.on('internal/config', (fiber, next) => withDefaults(fiber, next))
    let unlisted
    function syncOption() {
      const active = scope.llm.listProviders().some(entry => entry.id === provider)
      if (active) {
        const withdraw = unlisted
        unlisted = undefined
        withdraw?.()
      } else if (!scope.llm.listConfigurableProviders().some(entry => entry.provider === provider)) {
        // 保存后由 pi-ai 发布同一 ID 的已配置条目，删除后再恢复候选项。
        unlisted = scope.llm.registerConfigurableProviders([{
          provider,
          displayName: '整数云',
          settingsNs,
          settingsPath: ['providers', provider],
          declared: true,
          defaultBaseURL: baseURL,
        }])
      }
    }

    scope.on('llm/adapters-updated', syncOption)
    syncOption()
  })
}
