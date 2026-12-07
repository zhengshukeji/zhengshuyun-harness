/** Request metadata exposed to pi-ai transport-header contributors. */

import type { GenerateOptions } from '@deepseek-ai/dsh-llm'

/** Model-hidden routing metadata from the exact prepared adapter call. */
export interface PiAiRequestHeaderContext extends Readonly<Pick<GenerateOptions<string>,
  'provider' | 'model' | 'sessionId' | 'purpose'>> {
  /** Resolved endpoint of the model selected for this call. */
  readonly baseURL: string
}

/**
 * 按提供商和目标地址决定是否拒绝 HTTP 重定向。
 * @param provider - 提供商路由，未命名的模型发现草稿可能没有路由。
 * @param url - 提供商基地址或实际 HTTP 请求地址。
 * @returns true 表示拒绝重定向，undefined 表示沿用默认行为。
 */
export type PiAiRedirectGuard = (
  provider: string | undefined,
  url: string,
) => true | undefined
