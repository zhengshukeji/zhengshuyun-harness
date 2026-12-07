/** 读取专用 Key 和支持工具调用的文本模型，Key 只交给 Host。 */
import { readPlatform } from './logto.mjs'

/** 开发目录可能未填写能力，沿用 Harness 已支持的同名 DeepSeek 文本模型。 */
export const defaultModelId = 'deepseek-flash'

/** 旧版内置手填 Key 路由的 ID，用于识别已保存的配置和默认模型。 */
export const retiredManualProvider = 'zhengshuyun-manual'

const desktopRoutes = [
  { provider: 'zhengshuyun', displayName: '整数云', api: 'openai-completions', endpoint: '/v1/chat/completions' },
  { provider: 'zhengshuyun-responses', displayName: '整数云 [Responses 协议]', api: 'openai-responses', endpoint: '/v1/responses' },
  // Anthropic SDK 自行追加 /v1/messages。Gemini SDK 使用基地址自带的版本前缀。
  { provider: 'zhengshuyun-messages', displayName: '整数云 [Anthropic 协议]', api: 'anthropic-messages', endpoint: '/v1/messages', basePath: '' },
  {
    provider: 'zhengshuyun-gemini', displayName: '整数云 [Gemini 协议]', api: 'google-generative-ai',
    endpoint: '/v1beta/models/{model}:streamGenerateContent', basePath: '/v1beta',
  },
]

/** @returns 该供应商是否使用登录账号领取的桌面端专用 Key。 */
export function isDesktopProvider(provider) {
  return desktopRoutes.some(route => route.provider === provider)
}

/**
 * 使用桌面应用传给 Host 的版本标识整数云线上模型请求。
 * @param provider - 提供商路由。
 * @param url - 网关基地址或实际请求地址。
 * @returns 整数云线上路由的 User-Agent，其余路由保留原值。
 */
export function gatewayUserAgent(provider, url) {
  if (!isDesktopProvider(provider)) return undefined
  const target = URL.parse(url)
  if (target?.origin !== 'https://zhengshuyun.com'
    || (target.pathname !== '/v1' && !target.pathname.startsWith('/v1/'))) return undefined
  const version = process.env.DSH_CLIENT_VERSION
  if (version === undefined || version === '') throw new Error('整数云桌面应用缺少 DSH_CLIENT_VERSION')
  return `zhengshuyun-harness/${version}`
}

const reasoningLevels = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max']

function reasoningEfforts(advertised) {
  if (!Array.isArray(advertised)) return undefined
  const enabled = reasoningLevels.filter(level => advertised.includes(level))
  if (enabled.length === 0) return undefined
  return Object.fromEntries([
    ...(advertised.includes('none') ? [['off', 'none']] : []),
    ...enabled.map(level => [level, level]),
  ])
}

function formatBackendMessage(message, httpStatus) {
  if (typeof message !== 'string' || !message.trim()) return undefined
  const detail = message.replace(/\bsk-[A-Za-z0-9_*-]+/gu, '[密钥已隐藏]')
  return httpStatus === undefined ? detail : `${httpStatus} - ${detail}`
}

function gatewayError(body) {
  return body?.error ?? body
}

/** 使用网关的 JSON 错误正文，保留网络故障和限流的重试分类。 */
export async function* withGatewayMessages(stream, onIssue) {
  for await (const chunk of stream) {
    if (chunk.type !== 'finish' || chunk.reason.kind !== 'error') {
      if (chunk.type === 'finish' && (chunk.reason.kind === 'stop' || chunk.reason.kind === 'max-tokens')) onIssue?.('ready')
      yield chunk
      continue
    }
    const { failure } = chunk.reason
    // SDK 可能在错误正文前加 HTTP 状态；Gemini 也会在正文中给出数字状态码。
    const frame = /^(?:([45]\d\d)[^{}\r\n]*)?(\{[\s\S]*\})$/u.exec(failure.message)
    let error
    if (frame !== null) {
      try {
        error = gatewayError(JSON.parse(frame[2]))
      } catch (_nonJsonFailure) {
        // 无标准错误体时保留适配器原来的诊断。
      }
    }
    const httpStatus = failure.status ?? frame?.[1] ?? (typeof error?.code === 'number' ? error.code : undefined)
    const message = formatBackendMessage(error?.message, httpStatus)
    if (message === undefined) {
      yield chunk
      continue
    }
    const status = Number(httpStatus)
    let gatewayCode = error.code
    if (status === 401 && gatewayCode === 401 && error.status === 'UNAUTHENTICATED') gatewayCode = 'invalid_api_key'
    if (status === 402 && gatewayCode === 402 && error.status === 'RESOURCE_EXHAUSTED') gatewayCode = 'insufficient_quota'
    if (status === 401 && gatewayCode === 'invalid_api_key') onIssue?.('key')
    if (status === 402 && gatewayCode === 'insufficient_quota') {
      // 钱包和 Key 额度用同一个网关错误码，只有钱包错误适用充值入口。
      onIssue?.(error.message.startsWith('钱包可用余额不足') ? 'balance' : 'quota')
    }
    const translated = failure.code === 'AUTH' || failure.code === 'QUOTA'
    const code = translated && typeof gatewayCode === 'string' && /^[a-z][a-z0-9_]{0,63}$/u.test(gatewayCode)
      ? `zhengshuyun/${gatewayCode}` : failure.code
    yield { ...chunk, reason: { ...chunk.reason, failure: { ...failure, message, code } } }
  }
}

/** 登录或恢复会话时领取一次专用 Key。 */
export async function provisionDesktopKey(token, signal) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(15_000)])
  const { httpStatus, expired, data, message } = await readPlatform('/api/v1/me/desktop-api-keys/provision', token, deadline)
  if (expired) return { status: 'signed-out', message: formatBackendMessage(message, httpStatus) }
  if (data?.status !== 'ACTIVE') {
    return {
      status: data?.status === 'DISABLED' || data?.status === 'EXPIRED' ? 'key' : 'unavailable',
      message: formatBackendMessage(data?.message ?? message, httpStatus),
    }
  }
  if (!Number.isSafeInteger(data.id) || data.id <= 0
    || typeof data.plaintextApiKey !== 'string' || !/^sk-[A-Za-z0-9_-]+$/u.test(data.plaintextApiKey)) {
    throw new Error('无法从整数云获取桌面端密钥，请检查后端接口后重试')
  }
  return { status: 'ready', id: data.id, key: data.plaintextApiKey }
}

/** 网关拒绝本机 Key，Host 可以重新领取专用 Key。 */
export class DesktopKeyRejected extends Error {}

/** 读取现有 Key 的模型目录，按协议返回有对话模型的供应商。请求失败时由调用方保留已有目录。 */
export async function readDesktopModels(key, baseURL, signal) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(15_000)])
  const url = `${baseURL}/models`
  const userAgent = gatewayUserAgent('zhengshuyun', url)
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${key}`,
      ...(userAgent === undefined ? {} : { 'User-Agent': userAgent }),
    },
    redirect: 'error',
    signal: deadline,
  })
  const catalog = await response.json().catch(error => {
    if (response.ok) throw error
    return undefined
  })
  if (!response.ok) {
    const message = formatBackendMessage(gatewayError(catalog)?.message, response.status) ?? `HTTP ${response.status}`
    if (response.status === 401) throw new DesktopKeyRejected(message)
    throw new Error(message)
  }
  if (!Array.isArray(catalog?.data)) throw new Error('整数云模型列表格式无效')
  const models = new Map()
  for (const row of catalog.data) {
    const capabilities = row?.capabilities
    const input = capabilities?.inputModalities
    const supportsTools = capabilities?.supportsToolCall ?? (row?.id === defaultModelId)
    if (typeof row?.id !== 'string' || row.id.trim() === '' || supportsTools !== true
      || (Array.isArray(input) && !input.includes('text'))) continue
    const efforts = reasoningEfforts(capabilities?.reasoningEfforts)
    const model = {
      id: row.id,
      name: typeof row.display_name === 'string' && row.display_name.trim() ? row.display_name : row.id,
      input: Array.isArray(input) && input.includes('image') ? ['text', 'image'] : ['text'],
      ...(efforts === undefined ? {} : { reasoningEfforts: efforts }),
      ...(Number.isSafeInteger(capabilities?.contextWindow) && capabilities.contextWindow > 0
        ? { contextWindow: capabilities.contextWindow } : {}),
      ...(Number.isSafeInteger(capabilities?.maxOutputTokens) && capabilities.maxOutputTokens > 0
        ? { maxTokens: capabilities.maxOutputTokens } : {}),
    }
    models.set(row.id, { endpoints: row.supported_endpoints, model })
  }
  return desktopRoutes.flatMap(({ provider, displayName, api, endpoint, basePath }) => {
    const available = [...models.values()]
      .filter(({ endpoints }) => endpoints === undefined
        ? api === 'openai-completions'
        : Array.isArray(endpoints) && endpoints.includes(endpoint))
      .map(({ model }) => model)
    if (available.length === 0) return []
    const routeBaseURL = basePath === undefined ? baseURL : `${new URL(baseURL).origin}${basePath}`
    return [{ provider, displayName, api, baseURL: routeBaseURL, models: available }]
  })
}
