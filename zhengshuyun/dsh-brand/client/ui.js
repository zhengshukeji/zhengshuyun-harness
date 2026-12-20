/** 外部链接和账号状态提示。 */
import { createElement } from 'react'
import { IconWarningOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'

/** @param url - 交给桌面默认浏览器或网页新标签页打开的地址。 */
export function openExternal(url) {
  window.open(url, '_blank', 'noopener,noreferrer')
}

/**
 * @param props - 状态文案和可选的恢复操作。
 * @returns 带有状态提示的账号操作行。
 */
export function AccountAlert({ message, action }) {
  return createElement('div', { className: 'zhengshuyun-account-alert' },
    createElement('span', { className: 'zhengshuyun-account-alert-icon', 'aria-hidden': true },
      createElement(IconWarningOutlineRegular, { size: 14 })),
    createElement('span', { role: 'status', className: 'zhengshuyun-account-alert-text' }, message),
    action,
  )
}
