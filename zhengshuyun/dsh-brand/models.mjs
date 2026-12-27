/** 在 Host 读取可选 Key、绑定授权和可用的文本模型。 */
import { ACCOUNT_QUOTA_EXCEEDED_CODE, attributionHeaders } from '@deepseek-ai/dsh-llm'
import { readPlatform } from './logto.mjs'

/** 旧版内置手填 Key 路由的 ID，用于识别已保存的配置和默认模型。 */
export const retiredProviders = new Set(['deepseek-official', 'deepseek-account', 'zhengshuyun-manual'])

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
  const { httpStatus, code, message } = result
  const detail = formatResponseFailure(message, httpStatus)
  if (result.expired) return { status: 'signed-out', message: detail }
  // 控制台接口用 HTTP 200 封装业务失败，服务异常不应长时间锁死已分配的密钥。
  const rejected = httpStatus === 403 || httpStatus === 404 || code === 'FORBIDDEN' || code === 'NOT_FOUND'
  const status = rejected || code === 'COMMON_ERROR' ? 'key' : 'retry'
  return { status, rejected, message: detail }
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
export async function checkAssignedKey(id, model, token, signal) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(15_000)])
  const result = await readPlatform(`${keyPaths.assigned}/models/list/${id}`, token, deadline)
  if (!Array.isArray(result.data)) return keyAccessFailure(result)
  if (result.data.some(row => row?.text === true && row.name === model)) return { status: 'ready' }
  return { status: result.data.some(row => row?.text === true) ? 'model' : 'no-models' }
}

const desktopRoutes = [
  { provider: 'zhengshuyun', displayName: '整数云「Chat 协议」', api: 'openai-completions', endpoint: '/v1/chat/completions' },
  { provider: 'zhengshuyun-responses', displayName: '整数云「Responses 协议」', api: 'openai-responses', endpoint: '/v1/responses' },
  // Anthropic SDK 自行追加 /v1/messages。Gemini SDK 使用基地址自带的版本前缀。
  {
    provider: 'zhengshuyun-messages', displayName: '整数云「Anthropic 协议」', api: 'anthropic-messages',
    endpoint: '/v1/messages', basePath: '', compat: { forceAdaptiveThinking: true },
  },
  {
    provider: 'zhengshuyun-gemini', displayName: '整数云「Gemini 协议」', api: 'google-generative-ai',
    endpoint: '/v1beta/models/{model}:streamGenerateContent', basePath: '/v1beta', compat: { thinkingConfig: 'level' },
  },
]

/** @returns 该供应商是否使用登录账号领取的桌面端专用 Key。 */
export function isDesktopProvider(provider) {
  return desktopRoutes.some(route => route.provider === provider)
}

/**
 * 拒绝整数云线上模型网关的重定向，避免随重定向转发模型请求。
 * @param provider - 提供商路由。
 * @param url - 网关基地址或实际请求地址。
 * @returns {true | undefined} 匹配整数云线上模型路由时返回 true。
 */
export function rejectGatewayRedirects(provider, url) {
  if (!isDesktopProvider(provider)) return undefined
  const target = URL.parse(url)
  if (target?.origin !== 'https://zhengshuyun.com') return undefined
  if (provider === 'zhengshuyun-messages' && target.pathname === '/') return true
  const prefix = provider === 'zhengshuyun-gemini' ? '/v1beta' : '/v1'
  if (target.pathname !== prefix && !target.pathname.startsWith(prefix + '/')) return undefined
  return true
}

const reasoningPriority = ['high', 'xhigh', 'max', 'medium', 'low', 'minimal']

/** 云端的 none 对应关闭，default 不指定档位。Harness 要求至少有一个可开启的档位。 */
function reasoningEfforts(advertised) {
  if (!Array.isArray(advertised)) return false
  const enabled = reasoningPriority.filter(level => advertised.includes(level))
  if (enabled.length === 0) return false
  return Object.fromEntries([
    ...(advertised.includes('none') ? [['off', 'none']] : []),
    ...enabled.map(level => [level, level]),
  ])
}

function redact(message) {
  return message
    .replace(/\bBearer\s+[A-Za-z0-9._~-]+/giu, '[凭据已隐藏]')
    .replace(/\bsk-[A-Za-z0-9_*-]+/giu, '[密钥已隐藏]')
}

function formatBackendMessage(message, httpStatus) {
  if (typeof message !== 'string' || !message.trim()) return undefined
  const detail = redact(message.trim())
  return httpStatus === undefined ? detail : `${httpStatus} - ${detail}`
}

/**
 * @param message - 网关返回的错误消息。
 * @param httpStatus - 请求的 HTTP 状态码。
 * @returns 隐去凭据的错误信息，成功且无消息时返回 undefined。
 */
export function formatResponseFailure(message, httpStatus) {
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
    // Responses 带有提供商前缀，Anthropic 直接带 HTTP 状态，Gemini 则在错误体内给出数字状态。
    const prefix = /^(?:zhengshuyun-responses API error \(([45]\d\d)\):|([45]\d\d)\b[^{}\r\n]*)\s*/u.exec(failure.message)
    const body = failure.message.slice(prefix?.[0].length ?? 0).trim()
    let error
    if (body.startsWith('{')) {
      try {
        error = gatewayError(JSON.parse(body))
      } catch (_nonJsonFailure) {
        // 无标准错误体时保留适配器原来的诊断。
      }
    }
    const status = failure.status ?? (prefix ? Number(prefix[1] ?? prefix[2]) : undefined)
      ?? (Number.isInteger(error?.code) && error.code >= 400 && error.code <= 599 ? error.code : undefined)
    const message = formatBackendMessage(error?.message, status) ?? redact(failure.message)
    let code = failure.code
    if (failure.code === 'MISSING_CREDENTIAL') {
      // 直接使用已准备好的请求时，旧凭据可能已随切换被删除。
      yield { ...chunk, reason: { ...chunk.reason, failure: {
        ...failure, code: 'AUTH', message: '整数云 API Key 已切换或不可用，请重试或在设置的账号页重试连接',
      } } }
      continue
    }
    if (status === 401) {
      code = 'zhengshuyun/invalid_api_key'
      onIssue?.('key')
    } else if (status === 402) {
      // Anthropic 的 402 和 429 都叫 rate_limit_error，只有后者适合自动重试。
      code = ACCOUNT_QUOTA_EXCEEDED_CODE
      onIssue?.(message.includes('钱包可用余额不足') ? 'balance' : 'quota')
    } else if (status === 429) {
      code = 'RATE_LIMIT'
    } else if ((code === 'AUTH' || code === 'QUOTA') && typeof error?.code === 'string'
      && /^[a-z][a-z0-9_]{0,63}$/u.test(error.code)) {
      code = `zhengshuyun/${error.code}`
    }
    yield { ...chunk, reason: { ...chunk.reason, failure: { ...failure, message, code, ...(status === undefined ? {} : { status }) } } }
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
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${key}`,
      ...attributionHeaders(),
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
    const capabilities = row?.capabilities ?? {}
    const input = capabilities.inputModalities ?? ['text']
    if (typeof row?.id !== 'string' || row.id.trim() === '' || capabilities.supportsToolCall === false
      || !Array.isArray(input) || !input.includes('text') || !Array.isArray(row.supported_endpoints)) continue
    const { contextWindow, maxOutputTokens } = capabilities
    const model = {
      id: row.id,
      name: typeof row.display_name === 'string' && row.display_name.trim() ? row.display_name : row.id,
      input: input.includes('image') ? ['text', 'image'] : ['text'],
      reasoningEfforts: reasoningEfforts(capabilities.reasoningEfforts),
      ...(Number.isSafeInteger(contextWindow) && contextWindow > 0 ? { contextWindow } : {}),
      ...(Number.isSafeInteger(maxOutputTokens) && maxOutputTokens > 0 ? { maxTokens: maxOutputTokens } : {}),
    }
    models.set(row.id, { endpoints: row.supported_endpoints, model })
  }
  return desktopRoutes.flatMap(({ endpoint, basePath, ...route }) => {
    const available = [...models.values()]
      .filter(({ endpoints }) => endpoints.includes(endpoint))
      .map(({ model }) => model)
    if (available.length === 0) return []
    const routeBaseURL = basePath === undefined ? baseURL : `${new URL(baseURL).origin}${basePath}`
    return [{ ...route, baseURL: routeBaseURL, models: available, reasoningPriority }]
  })
}
