/** 桌面欢迎页通过本地 Host 的整数云账号服务跟踪 Logto 登录进度。 */
import type { AccountView } from '@deepseek-ai/dsh-deepseek-account/types'
import { accountView, type DesktopAccountBackend } from '../account-backend.ts'
import type { DesktopWelcomeBackend } from '../welcome-backend.ts'

/**
 * @param origin - 本次启动的 Host 地址。
 * @param cookie - 桌面主进程访问 Host 的凭据。
 * @param send - 欢迎页共用的 HTTP 客户端。
 * @param platformAccount - 同步产品统计策略的原生账号连接。
 * @returns Host 未提供整数云登录时返回 undefined，其他请求错误由启动流程处理。
 */
export async function connectLogtoAccount(
  origin: string,
  cookie: string,
  send: (input: string, init?: RequestInit) => Promise<Response>,
  platformAccount: DesktopAccountBackend,
): Promise<DesktopWelcomeBackend['account'] | undefined> {
  const requestAccount = (
    method: 'GET' | 'POST',
    params?: URLSearchParams,
    signal = AbortSignal.timeout(10_000),
  ): Promise<Response> => {
    const url = new URL('/api/zhengshuyun/account', origin)
    if (params !== undefined) url.search = params.toString()
    return send(url.href, { method, headers: { cookie }, redirect: 'error', signal })
  }
  const readAccount = async (response: Response): Promise<AccountView> => {
    if (!response.ok) throw new Error(`desktop welcome: local account request failed (${response.status})`)
    return accountView(await response.json())
  }
  const probe = await requestAccount('GET')
  if (probe.status === 404) {
    await probe.body?.cancel()
    return undefined
  }
  await readAccount(probe)
  let follow: ((state: AccountView) => void) | undefined
  return {
    state: async () => readAccount(await requestAccount('GET')),
    async start() {
      const state = await readAccount(await requestAccount('POST'))
      follow?.(state)
      return state
    },
    cancel: async id => readAccount(await requestAccount('POST', new URLSearchParams({ cancel: id }))),
    watch(listener, _failed, _expired, onAnalyticsEnabledChanged) {
      const lifetime = new AbortController()
      let following: string | undefined
      follow = (state) => {
        listener(state)
        const attempt = state.attempt
        const previous = following
        following = attempt?.id
        if (attempt === null || (attempt.phase !== 'waiting-browser' && attempt.phase !== 'exchanging') || previous === attempt.id) return
        const { id } = attempt
        const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(190_000)])
        const progress = async (exchange: boolean): Promise<void> => {
          const params = new URLSearchParams({ wait: id })
          if (exchange) params.set('exchange', '1')
          const result = await readAccount(await requestAccount('GET', params, signal))
          if (lifetime.signal.aborted || following !== id) return
          listener(result)
          if (exchange && result.attempt?.phase === 'exchanging') await progress(false)
        }
        void progress(attempt.phase === 'waiting-browser').catch(() => {
          if (lifetime.signal.aborted || following !== id) return
          following = undefined
          listener({ ...state, attempt: { id, phase: 'failed' } })
        })
      }
      // 平台的连接仍负责产品统计策略，登录进度由下游 Host 提供。
      const stopPolicy = platformAccount.watch(() => {}, () => {}, () => {}, onAnalyticsEnabledChanged)
      return () => {
        follow = undefined
        lifetime.abort()
        stopPolicy()
      }
    },
  }
}
