/** 侧栏和「更多」共用的官网快捷入口。 */
import { createElement } from 'react'
import { IconHubOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import { GiftIcon, referralUrl } from './account.js'
import { accountLocale, locale } from './locales.js'
import { openExternal } from './ui.js'

/**
 * @param ctx - 提供布局、侧栏插槽和翻译服务的插件上下文。
 * @param isDesktop - 桌面端同时提供账号菜单中的邀请奖励入口。
 */
export function registerSidebarLinks(ctx, isDesktop) {
  const links = [{
    id: 'zhengshuyun-toolbox', order: 15, locale, label: 'toolbox', icon: IconHubOutlineRegular, url: 'https://zhengshuyun.com/tools',
  }]
  if (isDesktop) links.push({
    id: 'zhengshuyun-referral', order: 16, locale: accountLocale, label: 'referral', icon: GiftIcon, url: referralUrl,
  })

  ctx.inject(['layout'], scope => {
    const { layout, slots } = scope
    slots.inject('main', function* () {
      // 上游只允许选择已注册的面板，打开外链前同步恢复原面板。
      for (const { id } of links) yield slots.register({ name: 'main', key: id }, () => null)
      let previous = layout.panelInfo.getSnapshot().activePanelId
      yield layout.panelInfo.subscribe(() => {
        const { activePanelId } = layout.panelInfo.getSnapshot()
        const link = links.find(entry => entry.id === activePanelId)
        if (!link) {
          previous = activePanelId
          return
        }
        layout.selectPanel(previous)
        openExternal(link.url)
      })
      yield slots.inject('sidebar.panellist', function* () {
        for (const { id, order, locale, label, icon } of links) {
          const t = scope.locale.bind(locale)
          yield slots.register({
            name: 'sidebar.panellist', id, order, locale, label: () => t(label),
          }, ({ size }) => createElement(icon, { size }))
        }
      })
    })
  })
}
