/** 桌面端的本机浏览器登录入口。 */
import { createElement, useEffect, useRef, useState } from 'react'
import { Button, writeClipboard } from '@deepseek-ai/dsh-client-ui-primitives'
import { openExternal } from './ui.js'

/**
 * @param props - 翻译函数和按需获取本机登录链接的操作。
 * @returns 本机浏览器登录入口。
 */
export function DesktopRemoteConnection({ t, loginUrl }) {
  const [status, setStatus] = useState(null)
  const pending = useRef(false)
  useEffect(() => () => { pending.current = false }, [])

  async function connect(action) {
    if (pending.current) return
    pending.current = true
    setStatus('browserLinkBusy')
    let failure = 'browserLinkFailed'
    try {
      const result = await loginUrl()
      if (!pending.current) return
      const url = result.ok && URL.parse(result.value)
      if (!url || !['http:', 'https:'].includes(url.protocol) || url.hostname !== '127.0.0.1'
        || url.username || url.password || !url.searchParams.get('token')) {
        setStatus(failure)
        return
      }
      if (action === 'copy') {
        failure = 'browserCopyFailed'
        const copied = await writeClipboard(url.href)
        if (pending.current) setStatus(copied ? 'browserLinkCopied' : failure)
      } else {
        failure = 'browserOpenFailed'
        openExternal(url.href)
        setStatus(null)
      }
    } catch {
      if (pending.current) setStatus(failure)
    } finally {
      pending.current = false
    }
  }

  const disabled = status === 'browserLinkBusy'
  return createElement('div', { className: 'zhengshuyun-account' },
    createElement('div', { className: 'zhengshuyun-account-group' },
      createElement('h3', { className: 'zhengshuyun-account-group-title' }, t('localBrowser')),
      createElement('div', { className: 'zhengshuyun-account-card' },
        createElement('div', null, t('browserDescription')),
        createElement('div', { className: 'zhengshuyun-account-contact' }, t('browserWarning')),
        createElement('div', { className: 'zhengshuyun-account-actions' },
          createElement(Button, { variant: 'outline', disabled, onClick: () => connect('copy') }, t('copyBrowserLink')),
          createElement(Button, { variant: 'primary', disabled, onClick: () => connect('open') }, t('openBrowser')),
        ),
        status && createElement('div', { role: 'status' }, t(status)),
      ),
    ),
  )
}
