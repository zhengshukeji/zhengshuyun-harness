/** 侧栏和「更多」共用的官网工具箱入口。 */
import { createElement } from 'react'
import { IconHubOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import { locale } from './locales.js'
import { openExternal } from './ui.js'

const panelId = 'zhengshuyun-toolbox'

/** @param ctx - 提供布局、侧栏插槽和翻译服务的插件上下文。 */
export function registerToolbox(ctx) {
  const t = ctx.locale.bind(locale)
  ctx.inject(['layout'], scope => {
    const { layout, slots } = scope
    slots.inject('main', function* () {
      // 上游只允许选择已注册的面板，打开外链前同步恢复原面板。
      yield slots.register({ name: 'main', key: panelId }, () => null)
      let previous = layout.panelInfo.getSnapshot().activePanelId
      yield layout.panelInfo.subscribe(() => {
        const { activePanelId } = layout.panelInfo.getSnapshot()
        if (activePanelId !== panelId) {
          previous = activePanelId
          return
        }
        layout.selectPanel(previous)
        openExternal('https://zhengshuyun.com/tools')
      })
      yield slots.inject('sidebar.panellist', () => slots.register({
        name: 'sidebar.panellist', id: panelId, order: 15, locale, label: () => t('toolbox'),
      }, ({ size }) => createElement(IconHubOutlineRegular, { size })))
    })
  })
}
