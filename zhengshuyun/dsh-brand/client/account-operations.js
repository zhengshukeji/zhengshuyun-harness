/** 账号请求、登录状态和凭据切换。 */
import { openExternal } from './ui.js'

const accountPath = '/api/zhengshuyun/account'

/**
 * @param query - 账号接口的查询字符串。
 * @param init - 请求方法和取消信号。
 * @returns 账号接口返回的 JSON 数据。
 */
export async function requestAccount(query, init) {
  const response = await fetch(`${accountPath}${query}`, { ...init, redirect: 'error' })
  if (!response.ok) throw new Error(`整数云账号请求失败（${response.status}）`)
  return response.json()
}

/**
 * @param accountView - 账号菜单与设置页共享的账号状态。
 * @param action - 登录、退出和切换操作的进度。
 * @param keyView - 账号页和模型菜单共享的密钥选择与列表。
 * @param signal - 插件卸载时取消未完成的请求。
 * @param hasRunningTasks - 查询退出会中断的任务，无法确认时返回 undefined。
 * @returns 账号操作和刷新方法。
 */
export function createAccountOperations(accountView, action, keyView, signal, hasRunningTasks) {
  let revision = 0
  let cancelling = false
  let keyRequest
  const waitForAttempt = id => requestAccount(`?wait=${encodeURIComponent(id)}`, { signal })

  function cancelKeyRequest() {
    if (!keyRequest) return
    keyRequest.abort()
    keyRequest = undefined
    if (!signal.aborted) keyView.set({ ...keyView.getSnapshot(), loading: false })
  }
  signal.addEventListener('abort', cancelKeyRequest, { once: true })

  function updateKeys({ activeKey, keys, keyOptionsStatus, links, modelStatus }) {
    const previous = keyView.getSnapshot()
    keyView.set({
      activeKey, keys: keys ?? previous.keys, links, modelStatus,
      loading: false, loadFailed: keyOptionsStatus !== undefined && keyOptionsStatus !== 'ready',
    })
  }

  async function refreshKeys() {
    if (signal.aborted || keyRequest || action.getSnapshot().busy || accountView.getSnapshot().status !== 'credential-stored') return
    const request = new AbortController()
    keyRequest = request
    keyView.set({ ...keyView.getSnapshot(), loading: true, loadFailed: false })
    try {
      const result = await requestAccount('?keys', { signal: request.signal })
      if (request.signal.aborted) return
      if (result.status === 'signed-out') publish(result)
      else updateKeys(result)
    } catch (_error) {
      if (!request.signal.aborted) keyView.set({ ...keyView.getSnapshot(), loading: false, loadFailed: true })
    } finally {
      if (keyRequest === request) keyRequest = undefined
    }
  }

  function publish(state, profileFailed = false) {
    const { status, account, modelStatus, activeKey } = state
    if (status !== 'credential-stored') {
      revision += 1
      cancelKeyRequest()
      keyView.set({})
    } else if (activeKey) {
      const previous = keyView.getSnapshot()
      if (previous.activeKey?.source !== activeKey.source || previous.activeKey?.id !== activeKey.id) {
        keyView.set({ ...previous, activeKey, links: state.links, modelStatus })
      }
    }
    const signOutReason = status === 'signed-out' ? modelStatus : undefined
    const nextAccount = status === 'credential-stored' ? account : undefined
    const failed = status === 'credential-stored' && nextAccount === undefined && profileFailed
    const current = accountView.getSnapshot()
    if (current.status === status && current.profileFailed === failed && current.signOutReason === signOutReason
      && current.account?.name === nextAccount?.name
      && current.account?.contact === nextAccount?.contact
      && current.account?.avatarUrl === nextAccount?.avatarUrl) return
    accountView.set({ status, account: nextAccount, profileFailed: failed, signOutReason })
  }

  async function refreshAccount(snapshot) {
    if (signal.aborted || action.getSnapshot().busy) return
    const current = ++revision
    try {
      let state = snapshot ?? await requestAccount('', { signal })
      if (signal.aborted || current !== revision) return
      // 凭据变更通知早于账号资料发布，等这次登录完成再取资料。
      if (state.attempt?.phase === 'committing') {
        state = await waitForAttempt(state.attempt.id)
        if (signal.aborted || current !== revision) return
      }
      if (state.status !== 'credential-stored' || state.account !== undefined) {
        publish(state)
        return
      }
      // 首次启动时服务端尚未加载账号资料，先保留已登录状态再补拉资料，避免重复闪切。
      publish({ ...state, account: accountView.getSnapshot().account })
      const profile = await requestAccount('?profile', { signal })
      if (!signal.aborted && current === revision) {
        publish(profile, profile.status === 'credential-stored' && profile.account === undefined)
      }
    } catch (error) {
      if (signal.aborted || current !== revision) return
      console.warn('整数云账号资料加载失败', error)
      const snapshot = accountView.getSnapshot()
      if (snapshot.status === 'credential-stored' && snapshot.account === undefined) {
        publish(snapshot, true)
      }
    }
  }

  function syncAccount(snapshot) {
    if (signal.aborted || action.getSnapshot().busy) return
    if (snapshot?.status === 'signed-out') {
      publish(snapshot)
    } else if (snapshot?.account !== undefined) {
      publish({ status: 'credential-stored', account: snapshot.account })
    }
  }

  async function run(busy, query, failure, confirmation) {
    if (signal.aborted || action.getSnapshot().busy) return
    revision += 1
    cancelKeyRequest()
    if (busy === 'login' || busy === 'logout') keyView.set({})
    const running = action.getSnapshot().running
    action.set({ busy, confirmation, running })
    try {
      let state = await requestAccount(query, { method: 'POST', signal })
      if (signal.aborted) return
      publish(state)
      if (state.modelStatus === 'cleanup-failed') {
        action.set({ error: 'cleanupFailed' })
        return
      }
      if (busy === 'login') {
        const { attempt } = state
        if (attempt?.phase === 'waiting-browser' || attempt?.phase === 'exchanging' || attempt?.phase === 'committing') {
          action.set({ busy, attempt })
          if (attempt.phase === 'waiting-browser' && attempt.authorizeUrl) openExternal(attempt.authorizeUrl)
          state = await waitForAttempt(attempt.id)
          if (signal.aborted) return
          publish(state)
          if (state.attempt?.phase !== 'cancelled' && state.status !== 'credential-stored') throw new Error('Integer Cloud sign-in did not complete')
        } else if (state.status !== 'credential-stored') throw new Error('Integer Cloud sign-in did not start')
      }
      action.set({})
      if (busy === 'login' && state.status === 'credential-stored' && state.account === undefined) await refreshAccount(state)
    } catch (_error) {
      if (!signal.aborted) action.set({ error: failure, confirmation, running })
    }
  }

  return {
    refreshAccount,
    refreshKeys,
    syncAccount,
    async switchKey(choice) {
      if (signal.aborted || action.getSnapshot().busy) return undefined
      revision += 1
      cancelKeyRequest()
      action.set({ busy: 'key' })
      try {
        const result = await requestAccount('?key', {
          method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(choice),
        })
        if (signal.aborted) return
        if (result.status === 'signed-out') publish(result)
        else if (result.switchStatus === 'ready') updateKeys(result)
        return result
      } finally {
        if (!signal.aborted) action.set({})
      }
    },
    signIn: () => run('login', '', 'signInFailed'),
    retryModels: () => run('retry', '?retry', 'modelRetry'),
    retryLogout: () => run('logout', '?logout', 'signOutFailed'),
    async requestConfirmation(confirmation) {
      if (signal.aborted || action.getSnapshot().busy) return
      action.set({ busy: 'checking' })
      const running = await hasRunningTasks().catch(() => undefined)
      if (!signal.aborted) action.set({ confirmation, running })
    },
    dismiss: () => {
      if (!action.getSnapshot().busy) action.set({})
    },
    confirm: () => {
      const { confirmation } = action.getSnapshot()
      if (confirmation === 'switch' || confirmation === 'reauthenticate') return run('login', '?switch', 'signInFailed')
      if (confirmation === 'logout') return run('logout', '?logout', 'signOutFailed', confirmation)
    },
    async cancel() {
      const current = action.getSnapshot()
      if (current.busy !== 'login' || !current.attempt?.id || cancelling) return
      cancelling = true
      try {
        await requestAccount(`?cancel=${encodeURIComponent(current.attempt.id)}`, { method: 'POST', signal })
      } catch (_error) {
        if (!signal.aborted && action.getSnapshot().attempt === current.attempt) action.set({ ...current, error: 'cancelFailed' })
      } finally {
        cancelling = false
      }
    },
  }
}
