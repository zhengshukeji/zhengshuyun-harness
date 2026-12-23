/** 侧栏工具箱的外部链接和菜单。 */
import { createElement, useState } from 'react'
import {
  Menu, Tooltip, IconDataOutlineRegular, IconEnhanceOutlineRegular,
  IconHubOutlineRegular, IconLayersOutlineRegular, IconSkillOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives'
import { openExternal } from './ui.js'

const toolboxLinks = [
  { id: 'extensionMarket', url: 'https://zhengshuyun.com/tools/market', icon: IconSkillOutlineRegular },
  { id: 'canvas', url: 'https://zhengshuyun.com/tools/canvas', icon: IconLayersOutlineRegular },
  { id: 'leaderboard', url: 'https://zhengshuyun.com/ai/leaderboard', icon: IconDataOutlineRegular },
  { id: 'toolboxHome', url: 'https://zhengshuyun.com/tools', icon: IconHubOutlineRegular, separatorBefore: true },
  { id: 'softwareCustomization', url: 'https://zhengshuyun.com/software', icon: IconEnhanceOutlineRegular },
]

/**
 * @param props - 侧栏展开状态和工具箱文案。
 * @returns 打开外部工具的菜单。
 */
export function SidebarShortcuts({ wide, t }) {
  const [open, setOpen] = useState(false)
  const label = t('toolbox')
  const items = toolboxLinks.flatMap(entry => [
    ...(entry.separatorBefore ? [{ type: 'separator', id: `${entry.id}-separator` }] : []),
    { id: entry.id, icon: createElement(entry.icon, { size: 16 }), label: t(entry.id) },
  ])
  const anchor = createElement(Tooltip, { label, disabled: wide || open, delayMs: 500, portal: true },
    createElement('button', {
      type: 'button', className: 'zhengshuyun-sidebar-shortcut',
      'aria-label': label, 'aria-haspopup': 'menu', 'aria-expanded': open,
      onClick: () => { setOpen(value => !value) },
    },
    createElement(IconHubOutlineRegular, { size: wide ? 16 : 18, 'aria-hidden': true }),
    wide && createElement('span', { className: 'zhengshuyun-sidebar-shortcut-label' }, label)),
  )
  return createElement('div', { className: 'zhengshuyun-sidebar-shortcuts', 'data-wide': wide },
    createElement(Menu, {
      open, portal: true, autoFocus: true, minWidthFromAnchor: true,
      className: 'zhengshuyun-toolbox-menu-anchor',
      anchor, items,
      onClose: () => { setOpen(false) },
      onSelect: id => {
        setOpen(false)
        const entry = toolboxLinks.find(item => item.id === id)
        if (entry !== undefined) openExternal(entry.url)
      },
    }),
  )
}
