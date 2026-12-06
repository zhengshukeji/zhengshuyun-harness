/** 在 SDK 完成请求头组装后应用按目标选择的应用标识。 */

import { LlmError } from '@deepseek-ai/dsh-llm'
import type { PiAiUserAgentResolver } from './types.ts'

const PRODUCT_VERSION = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+\/[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u

/**
 * 保留 SDK 请求，在匹配的目标上替换标识并阻止重定向。
 * @param provider - 提供商路由。
 * @param endpoint - 提供商基地址或已确定的模型发现地址。
 * @param resolve - 同步选择标识，返回 undefined 时保留原请求。
 * @returns 匹配端点时提供 Fetch 函数，否则返回 undefined。
 */
export function fetchWithUserAgent(
  provider: string | undefined,
  endpoint: string,
  resolve: PiAiUserAgentResolver | undefined,
): typeof fetch | undefined {
  if (resolve === undefined || resolve(provider, endpoint) === undefined) return undefined
  return async (input, init) => {
    const request = input instanceof Request ? input : undefined
    const url = typeof input === 'string' ? input : 'href' in input ? input.href : input.url
    const userAgent = resolve(provider, url)
    if (userAgent === undefined) return fetch(input, init)
    if (!PRODUCT_VERSION.test(userAgent)) {
      throw new LlmError('pi-ai 自定义 User-Agent 必须为 product/version', 'REQUEST_HEADERS')
    }
    const headers = new Headers(init?.headers ?? request?.headers)
    headers.set('user-agent', userAgent)
    return fetch(input, { ...init, headers, redirect: 'error' })
  }
}
