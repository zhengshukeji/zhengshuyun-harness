/** 在 Host 读取可选 Key、绑定授权和支持工具调用的文本模型。 */
import { readPlatform } from './logto.mjs'

/** 开发目录可能未填写能力，沿用 Harness 已支持的同名 DeepSeek 文本模型。 */
export const defaultModelId = 'deepseek-flash'

/** 旧版内置手填 Key 路由的 ID，用于识别已保存的配置和默认模型。 */
export const retiredManualProvider = 'zhengshuyun-manual'

const keyPaths = { owned: '/api/v1/me/api-keys', assigned: '/api/v1/me/assigned-api-keys' }
const desktopKeyName = '整数云客户端'

/** 校验选择器或本地登录记录中的 Key 标识。 */
export function isKeyChoice(choice) {
  return (choice?.source === 'owned' || choice?.source === 'assigned')
    && Number.isSafeInteger(choice.id) && choice.id > 0
}

/** 提取有效 Key 响应中的明文，仅由 Host 使用。 */
function keySecret(data) {
  if (!Number.isSafeInteger(data?.id) || data.id <= 0
    || typeof data.plaintextApiKey !== 'string' || !/^sk-[A-Za-z0-9_-]+$/u.test(data.plaintextApiKey)) {
    throw new Error('无法从整数云获取密钥，请重试')
  }
  return { status: 'ready', id: data.id, key: data.plaintextApiKey }
}

/** 读取可向界面公开的密钥元数据。余额为 null 时不限额，缺失时未知。 */
export async function readKeyOptions(source, token, signal) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(15_000)])
  const now = Date.now()
  const keys = []
  for (let pageNumber = 1; ; pageNumber += 1) {
    const result = await readPlatform(`${keyPaths[source]}/page`, token, deadline, { page: { pageNumber, pageSize: 100 } })
    if (result.expired) return { status: 'signed-out' }
    const page = result.data
    if (!Array.isArray(page?.records) || page.pageNumber !== pageNumber
      || !Number.isSafeInteger(page.totalPage) || page.totalPage < 0) return { status: 'retry' }
    for (const row of page.records) {
      if (!isKeyChoice({ source, id: row?.id }) || row.groupMode === 'NONE' || typeof row.name !== 'string') continue
      const status = row.enabled !== true ? 'disabled' : Date.parse(row.expiresAt) <= now ? 'expired' : 'ready'
      const { quotaBalance } = row
      keys.push({
        source: source === 'owned' && row.name === desktopKeyName ? 'default' : source,
        id: row.id, name: row.name, status,
        masked: row.maskedApiKey === 'sk-xxxxxx' ? row.maskedApiKey : undefined,
        ownerName: source === 'assigned' && typeof row.ownerName === 'string' ? row.ownerName : undefined,
        quotaBalance: quotaBalance === null || (typeof quotaBalance === 'string' && /^-?\d+(?:\.\d+)?$/u.test(quotaBalance))
          ? quotaBalance : undefined,
      })
    }
    if (pageNumber >= page.totalPage) return { status: 'ready', keys }
  }
}

function keyAccessFailure(result) {
  const { httpStatus, message } = result
  const detail = formatResponseFailure(message, httpStatus)
  if (result.expired) return { status: 'signed-out', message: detail }
  const status = httpStatus === 200 || httpStatus === 403 || httpStatus === 404 ? 'key' : 'retry'
  return { status, message: detail }
}

/** 通过登录授权读取指定 Key 的明文。 */
export async function revealSelectedKey(choice, token, signal) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(15_000)])
  const result = await readPlatform(`${keyPaths[choice.source]}/reveal/${choice.id}`, token, deadline)
  if (result.data === undefined) return keyAccessFailure(result)
  const key = keySecret(result.data)
  return key.id === choice.id ? key : { status: 'key' }
}

/** 每次调用前确认账号仍获分配该 Key，无需读取明文。 */
export async function checkAssignedKey(id, token, signal) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(15_000)])
  const result = await readPlatform(`${keyPaths.assigned}/models/list/${id}`, token, deadline)
  return Array.isArray(result.data) ? { status: 'ready' } : keyAccessFailure(result)
}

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
  const detail = message.trim()
    .replace(/\bBearer\s+[A-Za-z0-9._~-]+/giu, '[凭据已隐藏]')
    .replace(/\bsk-[A-Za-z0-9_*-]+/giu, '[密钥已隐藏]')
  return httpStatus === undefined ? detail : `${httpStatus} - ${detail}`
}

function formatResponseFailure(message, httpStatus) {
  const errorStatus = httpStatus >= 400 ? httpStatus : undefined
  return formatBackendMessage(message, errorStatus) ?? (errorStatus === undefined ? undefined : `HTTP ${errorStatus}`)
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
  if (expired) return { status: 'signed-out', message: formatResponseFailure(message, httpStatus) }
  if (data?.status !== 'ACTIVE') {
    return {
      status: data?.status === 'DISABLED' || data?.status === 'EXPIRED' ? 'key' : 'unavailable',
      message: formatResponseFailure(data?.message ?? message, httpStatus),
    }
  }
  return keySecret(data)
}

/** 模型目录请求失败，消息可展示给桌面用户。 */
export class DesktopModelRequestError extends Error {}

/** 网关拒绝本机 Key，Host 可以重新领取专用 Key。 */
export class DesktopKeyRejected extends DesktopModelRequestError {}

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
    if (response.ok) throw new DesktopModelRequestError('整数云模型列表格式无效', { cause: error })
    return undefined
  })
  if (!response.ok) {
    const message = formatResponseFailure(gatewayError(catalog)?.message, response.status) ?? `HTTP ${response.status}`
    if (response.status === 401) throw new DesktopKeyRejected(message)
    throw new DesktopModelRequestError(message)
  }
  if (!Array.isArray(catalog?.data)) throw new DesktopModelRequestError('整数云模型列表格式无效')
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
