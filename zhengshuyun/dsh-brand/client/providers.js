/** 在模型设置页展示由整数云账号管理的提供商。 */
import { createElement } from 'react'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives'
import { accountLocale } from './locales.js'
import { AccountAlert } from './ui.js'

function ManagedProviders({ useProviders, retry, t }) {
  const rows = useProviders(value => value)
  if (rows === null) return createElement(AccountAlert, {
    message: t('providersUnavailable'),
    action: createElement(Button, { variant: 'outline', size: 'sm', onClick: retry }, t('retry')),
  })
  if (!rows?.length) return null
  return createElement('ul', {
    className: 'zhengshuyun-managed-providers', 'aria-label': t('managedProviders'),
  }, rows.map(({ provider, displayName }) =>
    createElement('li', { key: provider, className: 'zhengshuyun-account-card' }, displayName)))
}

/** @param ctx - 桌面品牌插件的客户端上下文。 */
export function registerManagedProviders(ctx) {
  ctx.inject(['connection', 'remote', 'remote.llm'], scope => {
    const { generation } = scope.get('connection')
    const store = createSnapshotStore(undefined)
    let subscribers = 0
    let disposed = false
    let pending

    async function load() {
      if (disposed || !subscribers || pending || !generation.getSnapshot()) return
      const request = { stale: false }
      pending = request
      let rows = null
      try {
        const [registered, directory] = await Promise.all([
          scope.remote.llm.listProviders(),
          scope.remote.llm.listConfigurableProviders(),
        ])
        if (!registered.ok) throw registered.error
        if (!directory.ok) throw directory.error
        const active = new Set(registered.value.map(row => row.id))
        // 以服务端插件行的归属为准，避免把第三方注册的同名路由标为账号托管。
        rows = directory.value.filter(row =>
          row.settingsNs === 'zhengshuyun-brand' && row.settingsPath.length === 0 && active.has(row.provider))
      } catch (error) {
        if (pending === request && !request.stale) console.warn('整数云提供商列表加载失败', error)
      }
      if (pending !== request) return
      pending = undefined
      if (request.stale) void load()
      else store.set(rows)
    }

    function invalidate() {
      store.set(undefined)
      if (pending) pending.stale = true
      else void load()
    }

    const providers = {
      getSnapshot: store.getSnapshot,
      subscribe(listener) {
        const stop = store.subscribe(listener)
        if (++subscribers === 1 && store.getSnapshot() === undefined) void load()
        return () => {
          stop()
          --subscribers
        }
      },
    }
    scope.effect(() => scope.remote.$on('llm/adapters-updated', invalidate))
    scope.effect(() => generation.subscribe(() => {
      pending = undefined
      invalidate()
    }))
    scope.effect(() => () => {
      disposed = true
      pending = undefined
    })
    scope.slots.inject('settings.models.footer', () => scope.slots.register({
      name: 'settings.models.footer', id: 'zhengshuyun-managed-providers', locale: accountLocale,
      inject: () => ({ hooks: { providers }, retry: invalidate }),
    }, ManagedProviders))
  })
}
