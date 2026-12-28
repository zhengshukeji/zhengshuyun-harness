/** 侧栏和「更多」共用的入口名称与快捷操作。 */
import { createElement } from 'react'
import { IconHubOutlineRegular, IconRemoteConnectionOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import { locale } from './locales.js'
import { openExternal } from './ui.js'

/** @param ctx - 提供侧栏插槽和语言设置的品牌插件上下文。 */
export function registerAutomationLabel(ctx) {
  const name = 'sidebar.panellist'
  const t = ctx.locale.bind(locale)
  ctx.slots.inject(name, function* () {
    let original
    let dispose
    function sync() {
      // 读取被覆盖的原入口，权限撤销或插件卸载时一并移除简称。
      const entry = ctx.locale.getSnapshot().active === 'zh'
        ? ctx.slots.entries(name).find(item => item.options.id === 'schedules' && item.locale === 'schedule.manager')
        : undefined
      if (entry === original) return
      dispose?.()
      original = entry
      dispose = entry && ctx.slots.register({
        name, ...entry.options, priority: -1, locale, label: () => t('automation'),
      }, entry.component)
    }
    yield ctx.slots.subscribe(name, sync)
    yield ctx.locale.subscribe(sync)
    yield () => dispose?.()
    sync()
  })
}

function registerLink({ layout, slots }, { id, order, label, icon, open }) {
  return slots.inject('main', function* () {
    // 上游只允许选择已注册的面板，执行快捷操作前同步恢复原面板。
    yield slots.register({ name: 'main', key: id }, () => null)
    let previous = layout.panelInfo.getSnapshot().activePanelId
    yield layout.panelInfo.subscribe(() => {
      const { activePanelId } = layout.panelInfo.getSnapshot()
      if (activePanelId !== id) {
        previous = activePanelId
        return
      }
      layout.selectPanel(previous)
      open()
    })
    yield slots.inject('sidebar.panellist', () => slots.register({
      name: 'sidebar.panellist', id, order, label,
    }, ({ size }) => createElement(icon, { size })))
  })
}

/** @param ctx - 提供布局、侧栏插槽和翻译服务的插件上下文。 */
export function registerToolbox(ctx) {
  const t = ctx.locale.bind(locale)
  ctx.inject(['layout'], scope => {
    registerLink(scope, {
      id: 'zhengshuyun-toolbox', order: 15, label: () => t('toolbox'), icon: IconHubOutlineRegular,
      open: () => openExternal('https://zhengshuyun.com/tools'),
    })
  })
}

function LanIndicator({ useLan, t }) {
  const enabled = useLan(value => Boolean(value.state?.address))
  return enabled ? createElement('span', {
    className: 'zhengshuyun-lan-indicator', role: 'img', 'aria-label': t('lanEnabled'),
  }) : null
}

/**
 * @param ctx - 桌面客户端插件上下文。
 * @param lan - 与设置页共享的局域网访问状态。
 */
export function registerRemoteConnection(ctx, lan) {
  ctx.inject(['layout', 'settingsNavigation'], scope => {
    const { slots, settingsNavigation } = scope
    const id = 'zhengshuyun-remote-connection'
    slots.inject('settings.remoteConnection.extensions', function* () {
      const t = scope.locale.bind('remoteConnection')
      yield registerLink(scope, {
        id, order: 16, label: () => t('title'), icon: IconRemoteConnectionOutlineRegular,
        open: () => settingsNavigation.open({ section: 'remote-connection' }),
      })
      yield slots.inject('sidebar.panellist.trailing', () => slots.register({
        name: 'sidebar.panellist.trailing', id, locale, inject: () => ({ hooks: { lan } }),
      }, LanIndicator))
    })
  })
}
