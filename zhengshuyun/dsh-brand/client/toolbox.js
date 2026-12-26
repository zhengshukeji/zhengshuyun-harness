/** 工具箱与侧栏共用面板标识，导航、折叠和固定状态由工作区管理。 */
import { createElement } from 'react'
import {
  IconAppsAddOutlineRegular, IconGaugeOutlineMedium, IconHubOutlineRegular,
  IconLayersOutlineMedium, IconRightUpOutlineRegular, IconSlidersTwoOutlineMedium,
} from '@deepseek-ai/dsh-client-ui-primitives'
import { locale } from './locales.js'
import './toolbox.css'

const panelId = 'zhengshuyun-toolbox'
const tools = [
  { id: 'extensionMarket', url: 'https://zhengshuyun.com/tools/market', icon: IconAppsAddOutlineRegular },
  { id: 'canvas', url: 'https://zhengshuyun.com/tools/canvas', icon: IconLayersOutlineMedium },
  { id: 'leaderboard', url: 'https://zhengshuyun.com/ai/leaderboard', icon: IconGaugeOutlineMedium },
  { id: 'softwareCustomization', url: 'https://zhengshuyun.com/software', icon: IconSlidersTwoOutlineMedium },
]
const external = { target: '_blank', rel: 'noopener noreferrer' }

function ToolboxIcon({ size }) {
  return createElement(IconHubOutlineRegular, { size })
}

function ToolCard({ tool: { id, url, icon }, t }) {
  const descriptionId = panelId + '-' + id
  const className = id === 'softwareCustomization' ? 'zhengshuyun-toolbox-service' : 'zhengshuyun-toolbox-feature'
  return createElement('a', {
    ...external, href: url, className, 'data-tool': id, 'aria-label': t(id), 'aria-describedby': descriptionId,
  },
    createElement('div', { className: 'zhengshuyun-toolbox-art', 'aria-hidden': true },
      createElement('span', null, createElement(icon, { size: 32 }))),
    createElement('div', { className: 'zhengshuyun-toolbox-copy' },
      createElement('h2', null, t(id), createElement(IconRightUpOutlineRegular, { size: 18 })),
      createElement('p', { id: descriptionId }, t(id + 'Description'))),
  )
}

function ToolboxPage({ t }) {
  return createElement('section', { className: 'zhengshuyun-toolbox', 'aria-label': t('toolbox') },
    createElement('div', { className: 'zhengshuyun-toolbox-content' },
      createElement('header', { 'data-window-drag': '' },
        createElement('h1', null, t('toolbox')),
        createElement('a', { ...external, href: 'https://zhengshuyun.com/tools' },
          t('toolboxHome'), createElement(IconRightUpOutlineRegular, { size: 16 }))),
      createElement('div', { className: 'zhengshuyun-toolbox-grid' },
        tools.map(tool => createElement(ToolCard, { key: tool.id, tool, t })))))
}

/** @param ctx - 提供主面板、侧栏及翻译服务的插件上下文。 */
export function registerToolbox(ctx) {
  const t = ctx.locale.bind(locale)
  ctx.slots.inject('main', function* () {
    yield ctx.slots.register({ name: 'main', key: panelId, locale }, ToolboxPage)
    yield ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
      name: 'sidebar.panellist', id: panelId, order: 15, locale, label: () => t('toolbox'),
    }, ToolboxIcon))
  })
}
