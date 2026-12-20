/** 注册整数云工作区的品牌、工具入口和桌面设置。 */
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { locale, messages, accountLocale, accountMessages } from './client/locales.js'
import { SidebarBrandName, HomeBrand, SidebarMark } from './client/brand.js'
import { SidebarShortcuts } from './client/toolbox.js'
import { createAccountOperations } from './client/account-operations.js'
import { AccountLauncher, AccountSection } from './client/account.js'
import {
  resolveDesktopUpdates, createSignedUpdateOperations, createDesktopUpdateOperations, DesktopUpdateDialog,
  DesktopVersionRow, DesktopUpdateRow, DesktopUpdateRailShortcut,
} from './client/updates.js'
import { DesktopRemoteConnection } from './client/remote.js'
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
  ctx.slots.inject('sidebar.panellist.shortcuts', () =>
    ctx.slots.register({ name: 'sidebar.panellist.shortcuts', locale }, SidebarShortcuts))
  if (location.protocol !== 'dsh-app:' || location.hostname !== 'app') return
  const desktopVersion = window.__ZHENGSHUYUN_DESKTOP_VERSION__
  if (typeof desktopVersion === 'string') {
    ctx.slots.inject('settings.general.group.updates.item', () => ctx.slots.register({
      name: 'settings.general.group.updates.item', id: 'current-version', priority: -1, order: 101, locale: 'settings',
      inject: () => ({ version: desktopVersion }),
    }, DesktopVersionRow))
  }
  ctx.effect(() => ctx.locale.register(accountLocale, accountMessages))
  ctx.inject(['remote', 'remote.remoteConnection'], scope => {
    scope.slots.inject('settings.section', () => scope.slots.register({
      name: 'settings.section', id: 'remote-connection', order: 25, locale: accountLocale,
      label: () => scope.locale.bind(accountLocale)('remoteConnection'),
      inject: () => ({ loginUrl: () => scope.remote.remoteConnection.loginUrl() }),
    }, DesktopRemoteConnection))
  })
  const nativeUpdates = resolveDesktopUpdates()
  let openUpdateCheck = nativeUpdates === undefined ? undefined : () => nativeUpdates.open()
  const updateHint = createSnapshotStore(undefined)
  let onUpdateShortcut
  if (nativeUpdates?.brand || window.__ZHENGSHUYUN_DESKTOP_UPDATE_CHECK__ === true) {
    const update = createSnapshotStore(undefined)
    let revealFile
    if (!nativeUpdates?.brand) ctx.inject(['remote', 'remote.desktopFiles'], scope => {
      scope.effect(() => {
        revealFile = path => scope.remote.desktopFiles.open({ path, action: 'reveal' })
        return () => { revealFile = undefined }
      })
    })
    const updateOperations = nativeUpdates?.brand
      ? createSignedUpdateOperations(update, updateHint, nativeUpdates)
      : createDesktopUpdateOperations(update, updateHint, async path => {
        const result = await revealFile?.(path)
        if (!result?.ok) throw new Error('无法打开安装包所在文件夹')
      })
    openUpdateCheck = async () => updateOperations.check(true)
    onUpdateShortcut = () => updateOperations.triggerShortcut()
    ctx.effect(() => {
      updateOperations.start()
      return updateOperations.dispose
    })
    ctx.slots.inject('shell.overlay', () => ctx.slots.register({
      name: 'shell.overlay', id: 'zhengshuyun-desktop-update-dialog', locale: accountLocale,
      inject: () => ({ operations: updateOperations, version: desktopVersion, hooks: { update } }),
    }, DesktopUpdateDialog))
    ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
      name: 'sidebar.footer.action', id: 'zhengshuyun-desktop-update-shortcut', order: 100, locale: accountLocale,
      inject: () => ({ onTrigger: onUpdateShortcut, hooks: { updateHint } }),
    }, DesktopUpdateRailShortcut))
  }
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
    inject: () => ({ operations, openUpdateCheck, onUpdateShortcut, hooks: { account, action, updateHint } }),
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
