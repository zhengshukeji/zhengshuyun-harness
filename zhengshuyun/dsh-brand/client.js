/** 注册整数云工作区的品牌、工具入口和桌面设置。 */
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { locale, messages, accountLocale, accountMessages } from './client/locales.js'
import { SidebarBrandName, HomeBrand, SidebarMark } from './client/brand.js'
import { SidebarShortcuts } from './client/toolbox.js'
import { createAccountOperations } from './client/account-operations.js'
import { AccountLauncher, AccountSection } from './client/account.js'
import { registerManagedProviders } from './client/providers.js'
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
  ctx.slots.inject('conversation.hero.brand.mark', () =>
    ctx.slots.register({ name: 'conversation.hero.brand.mark', locale }, HomeBrand))
  ctx.slots.inject('sidebar.footer.action', () =>
    ctx.slots.register({ name: 'sidebar.footer.action', id: 'zhengshuyun-toolbox', locale }, SidebarShortcuts))
  if (location.protocol !== 'dsh-app:' || location.hostname !== 'app') return
  const desktopVersion = window.__ZHENGSHUYUN_DESKTOP_VERSION__
  if (typeof desktopVersion === 'string') {
    const name = 'settings.general.group.updates.item'
    ctx.slots.inject(name, function* () {
      // 安装包只用稳定通道，同时隐藏下拉框和连点版本号解锁入口。
      yield ctx.slots.register({ name, id: 'desktop-update-channel', priority: -1, order: 100 }, () => null)
      yield ctx.slots.register({
        name, id: 'current-version', priority: -1, order: 101, locale: 'settings',
        inject: () => ({ version: desktopVersion }),
      }, DesktopVersionRow)
    })
  }
  ctx.effect(() => ctx.locale.register(accountLocale, accountMessages))
  registerManagedProviders(ctx)
  const nativeUpdates = resolveDesktopUpdates()
  const openUpdateCheck = nativeUpdates === undefined ? undefined : () => nativeUpdates.open()
  const account = createSnapshotStore({ status: 'loading' })
  const action = createSnapshotStore({})
  const controller = new AbortController()
  const operations = createAccountOperations(account, action, controller.signal)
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
  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section', id: 'account', priority: -1, order: -10,
    label: () => ctx.locale.bind(accountLocale)('nav'), locale: accountLocale,
    inject: () => ({ operations, hooks: { account, action } }),
  }, AccountSection))
  if (openUpdateCheck !== undefined) {
    ctx.slots.inject('settings.general.group.updates.item', () => ctx.slots.register({
      name: 'settings.general.group.updates.item', id: 'zhengshuyun-check-updates', order: 102, locale: accountLocale,
      inject: () => ({ openUpdateCheck }),
    }, DesktopUpdateRow))
  }
}
