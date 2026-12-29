/** 注册整数云工作区的品牌、工具入口和桌面设置。 */
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { locale, messages, accountLocale, accountMessages } from './client/locales.js'
import { SidebarBrandName, HomeBrand, SidebarMark } from './client/brand.js'
import { LanAccess, SkipPreviewNotice, watchLan } from './client/lan.js'
import { registerAutomationLabel, registerRemoteConnection, registerToolbox } from './client/sidebar-links.js'
import { createAccountOperations } from './client/account-operations.js'
import { AccountLauncher, AccountSection, AccountQuotaNotice, registerAccountErrors } from './client/account.js'
import { KEY_PANE, KeyMenuOption, KeyMenuPane } from './client/api-key.js'
import { registerManagedProviders } from './client/providers.js'
import { registerPluginUpdates } from './client/plugin-updates.js'
import { registerWebProviderHints } from './client/web-settings.js'
import { resolveDesktopUpdates, DesktopVersionRow, DesktopUpdateRow } from './client/updates.js'
import './client/styles.css'

export const inject = ['slots', 'locale']

/** @param ctx - 提供插槽、语言包和桌面远程服务的插件上下文。 */
export function apply(ctx) {
  ctx.effect(() => ctx.locale.register(locale, messages))
  ctx.slots.inject('sidebar.brand.mark', () =>
    ctx.slots.inject('sidebar.brand.name', function* () {
      yield ctx.slots.register({ name: 'sidebar.brand.mark' }, SidebarMark)
      yield ctx.slots.register({ name: 'sidebar.brand.name', locale }, SidebarBrandName)
    }))
  const placeholder = 'conversation.input.placeholder'
  const registerHomeHint = id => ctx.slots.inject(placeholder, () => ctx.slots.register({
    name: placeholder, locale, priority: 100,
    select: ({ sessionId }) => sessionId === id ? true : null,
  }, ({ t }) => t('homePlaceholder')))
  ctx.slots.inject('conversation.hero.brand.mark', () => ctx.slots.register({
    name: 'conversation.hero.brand.mark', locale,
    inject: () => ({ hooks: { locale: ctx.locale }, registerHomeHint }),
  }, HomeBrand))
  registerAutomationLabel(ctx)
  registerToolbox(ctx)
  const desktop = window.__ZHENGSHUYUN_DESKTOP__
  if (location.protocol !== 'dsh-app:' || location.hostname !== 'app') {
    if (desktop) ctx.slots.inject('settings.onboarding', () => ctx.slots.register({
      name: 'settings.onboarding', id: 'welcome-notice', priority: -1, order: -100,
    }, SkipPreviewNotice))
    return
  }
  ctx.effect(() => ctx.locale.register(accountLocale, accountMessages))
  registerAccountErrors(ctx)
  const lan = createSnapshotStore({})
  ctx.slots.inject('settings.remoteConnection.extensions', function* () {
    const { updateLan, dispose } = watchLan(lan)
    yield dispose
    yield ctx.slots.register({
      name: 'settings.remoteConnection.extensions', id: 'zhengshuyun-lan', order: -1, locale,
      inject: () => ({ hooks: { lan }, updateLan }),
    }, LanAccess)
  })
  registerRemoteConnection(ctx, lan)
  if (typeof desktop?.version === 'string') {
    const name = 'settings.general.group.updates.item'
    ctx.slots.inject(name, function* () {
      // 隐藏通道选择和连点版本号解锁入口。
      yield ctx.slots.register({ name, id: 'desktop-update-channel', priority: -1, order: 100 }, () => null)
      yield ctx.slots.register({
        name, id: 'current-version', priority: -1, order: 101, locale: 'settings',
        inject: () => ({ version: desktop.version }),
      }, DesktopVersionRow)
    })
  }
  registerManagedProviders(ctx)
  registerPluginUpdates(ctx)
  registerWebProviderHints(ctx)
  const nativeUpdates = desktop?.updates ? resolveDesktopUpdates() : undefined
  const openUpdateCheck = nativeUpdates === undefined ? undefined : () => nativeUpdates.open()
  const account = createSnapshotStore({ status: 'loading' })
  const action = createSnapshotStore({})
  const keys = createSnapshotStore({})
  const controller = new AbortController()
  const operations = createAccountOperations(account, action, keys, controller.signal, async () => {
    const result = await ctx.get('remote')?.account.hasRunningAccountTasks()
    return result?.ok ? result.value : undefined
  })
  ctx.effect(() => () => { controller.abort() })
  ctx.inject(['remote'], accountCtx => {
    accountCtx.effect(() => accountCtx.remote.$on('credentials/record-updated', key => {
      if (key.startsWith('zhengshuyun-brand/logto-')) void operations.refreshAccount()
    }))
    accountCtx.on('connection/reset', () => { void operations.refreshAccount() })
    void operations.refreshAccount()
  })
  ctx.slots.inject('settings.launcher', () => ctx.slots.register({
    name: 'settings.launcher', priority: -1, locale: accountLocale,
    inject: () => ({ operations, openUpdateCheck, hooks: { account, action } }),
  }, AccountLauncher))
  ctx.inject(['settingsNavigation'], scope => scope.slots.inject('shell.quota-notice', () => scope.slots.register({
    name: 'shell.quota-notice', locale: accountLocale,
    select: owner => owner.code === 'ACCOUNT_QUOTA' ? owner : null,
    inject: () => ({
      hooks: { account },
      openAccount: () => scope.settingsNavigation.open({ section: 'account' }),
    }),
  }, AccountQuotaNotice)))
  const injectAccount = () => ({ operations, hooks: { account, action, keys } })
  ctx.slots.inject('conversation.input.model.options', () => ctx.slots.register({
    name: 'conversation.input.model.options', id: KEY_PANE, order: 100, locale: accountLocale,
    inject: injectAccount,
  }, KeyMenuOption))
  ctx.slots.inject('conversation.input.model.pane', () => ctx.slots.register({
    name: 'conversation.input.model.pane', key: KEY_PANE, locale: accountLocale,
    inject: injectAccount,
  }, KeyMenuPane))
  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section', id: 'account', priority: -1, order: -10,
    label: () => ctx.locale.bind(accountLocale)('nav'), locale: accountLocale,
    inject: injectAccount,
  }, AccountSection))
  if (openUpdateCheck !== undefined) {
    ctx.slots.inject('settings.general.group.updates.item', () => ctx.slots.register({
      name: 'settings.general.group.updates.item', id: 'zhengshuyun-check-updates', order: 102, locale: accountLocale,
      inject: () => ({ openUpdateCheck }),
    }, DesktopUpdateRow))
  }
}
