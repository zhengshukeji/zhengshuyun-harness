/** 在 SDK 的 HTTP 请求中执行按目标地址选择的重定向规则。 */

import type { PiAiRedirectGuard } from './types.ts'

/**
 * 保留 SDK 请求，并按实际发送地址执行重定向规则。
 * @param provider - 提供商路由。
 * @param baseURL - 提供商基地址。
 * @param rejectRedirects - 判断目标地址是否应拒绝重定向。
 * @returns 基地址匹配时提供 Fetch 函数，否则返回 undefined。
 */
export function fetchWithRedirectGuard(
  provider: string,
  baseURL: string,
  rejectRedirects: PiAiRedirectGuard | undefined,
): typeof fetch | undefined {
  if (rejectRedirects === undefined || !rejectRedirects(provider, baseURL)) return undefined
  return (input, init) => {
    const url = typeof input !== 'string' && 'url' in input ? input.url : String(input)
    if (rejectRedirects(provider, url)) return fetch(input, { ...init, redirect: 'error' })
    return fetch(input, init)
  }
}
