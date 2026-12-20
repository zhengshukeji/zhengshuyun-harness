/** API Key 列表、切换和模型状态。 */
import { createElement, useEffect, useRef, useState } from 'react'
import { Button, Menu, Modal, Tag, IconChevronsUpDownOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
import { requestAccount } from './account-operations.js'
import { openExternal, AccountAlert } from './ui.js'

const keySwitchReasons = {
  key: 'switchKeyUnavailable', 'no-models': 'switchKeyNoModels',
  'signed-out': 'switchKeySignedOut', timeout: 'switchKeyTimeout',
}

function formatCurrency(value, currency) {
  return new Intl.NumberFormat(document.documentElement.lang || 'zh-CN', {
    style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(value)
}

/**
 * @param props - 账号操作、密钥管理地址和忙碌状态。
 * @returns 密钥选择器和模型可用性提示。
 */
export function KeyCard({ t, operations, busy, manageKeyUrl }) {
  const [view, setView] = useState()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [switchError, setSwitchError] = useState()
  const [feedbackFocused, setFeedbackFocused] = useState(false)
  const [revision, setRevision] = useState(0)
  const keyTrigger = useRef(null)
  const refreshing = busy === 'retry'
  const authBusy = busy === 'login' || busy === 'logout'
  const needsSignIn = switchError?.status === 'signed-out'
  const reload = () => {
    setLoading(true)
    setLoadFailed(false)
    setRevision(value => value + 1)
  }

  useEffect(() => {
    if (refreshing || authBusy) return
    const controller = new AbortController()
    const { signal } = controller
    setLoading(true)
    setLoadFailed(false)
    requestAccount('?keys', { signal }).then(result => {
      if (signal.aborted) return
      if (result.status === 'signed-out') return operations.syncAccount(result)
      setView(previous => ({ ...previous, ...result, keys: result.keys ?? previous?.keys }))
      setLoadFailed(result.keyOptionsStatus !== 'ready')
    }).catch(() => {
      if (!signal.aborted) setLoadFailed(true)
    }).finally(() => {
      if (!signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [revision, refreshing, authBusy, operations])

  useEffect(() => {
    if (switchError === undefined || needsSignIn || feedbackFocused) return
    const timer = setTimeout(() => setSwitchError(undefined), 5_000)
    return () => clearTimeout(timer)
  }, [switchError, needsSignIn, feedbackFocused])

  const current = view?.activeKey
  const keys = view?.keys ?? []
  const keyId = key => key.source === 'default' ? 'default' : `${key.source}:${key.id}`
  const selected = current === undefined ? undefined : keys.find(key => keyId(key) === keyId(current))
  const defaultKey = {
    source: 'default',
    status: 'ready',
    ...keys.find(key => key.source === 'default'),
    name: t('defaultKey'),
  }
  const assigned = new Map()
  for (const key of keys) {
    if (key.source !== 'assigned') continue
    const owner = key.ownerName?.trim() ?? ''
    const group = assigned.get(owner)
    if (group === undefined) assigned.set(owner, [key])
    else group.push(key)
  }
  const groups = [
    { id: 'owned', label: t('ownedKeys'), keys: [defaultKey, ...keys.filter(key => key.source === 'owned')] },
    ...Array.from(assigned, ([owner, ownerKeys]) => ({
      id: `assigned-group:${owner}`, label: owner || t('assignedKeys'), keys: ownerKeys,
    })),
  ]
  const reason = key => key?.status === 'disabled' ? t('disabledKey') : key?.status === 'expired' ? t('expiredKey') : undefined
  const title = current?.source === 'default' ? defaultKey.name : selected?.name ?? t('unknownKey')
  const quotaText = key => typeof key?.quotaBalance === 'string'
    ? formatCurrency(key.quotaBalance, 'CNY')
    : key?.quotaBalance === null ? t('unlimitedKey') : undefined
  const label = key => {
    const meta = reason(key) ?? quotaText(key)
    return createElement('span', { className: 'zhengshuyun-account-key-option' },
      createElement('span', { className: 'zhengshuyun-account-key-option-name' }, key.name),
      meta && createElement('span', { className: 'zhengshuyun-account-key-meta' }, meta),
    )
  }
  const items = []
  for (const group of groups) {
    if (group.keys.length === 0) continue
    items.push({ type: 'label', id: group.id, text: group.label })
    items.push(...group.keys.map(key => ({ id: keyId(key), label: label(key), disabled: key.status !== 'ready' })))
  }

  async function select(id) {
    setOpen(false)
    setSwitchError(undefined)
    setFeedbackFocused(false)
    const choice = id === 'default' ? defaultKey : keys.find(key => keyId(key) === id)
    if (choice === undefined || (current !== undefined && keyId(current) === id)) return
    try {
      const result = await operations.switchKey({ source: choice.source, id: choice.id })
      if (result?.switchStatus === 'ready') {
        setView(previous => ({ ...previous, ...result }))
        reload()
      } else if (result?.status === 'signed-out') {
        operations.syncAccount(result)
      } else {
        setSwitchError({ id, message: result?.switchMessage, status: result?.switchStatus })
      }
    } catch (_error) {
      setSwitchError({ id })
    }
  }

  const keyLoading = view === undefined && loading
  const switching = busy === 'key'
  const quotaBalance = selected?.id === current?.id ? selected?.quotaBalance : undefined
  const limitedBalance = typeof quotaBalance === 'string'
    ? formatCurrency(quotaBalance, 'CNY')
    : undefined
  const unlimited = quotaBalance === null
  const switchErrorText = switchError
    && t('switchKeyFailed') + (switchError.message ?? t(keySwitchReasons[switchError.status] ?? 'switchKeyRetry'))
  const dismissSwitchError = () => setSwitchError(undefined)
  const name = switching ? t('switchingKey') : keyLoading ? t('loading') : current === undefined ? t('noKey') : title
  const detail = reason(selected)
  const modelMessage = {
    retry: 'modelRetry', key: 'selectedKeyUnavailable', 'no-models': 'noModels',
    balance: 'modelBalance', quota: 'modelQuota', 'select-model': 'selectModel',
  }[view?.modelStatus]
  return createElement('div', { className: 'zhengshuyun-account-group' },
    createElement('h3', { className: 'zhengshuyun-account-group-title' }, t('apiKey')),
    createElement('div', { className: 'zhengshuyun-account-card' },
      createElement('div', { className: 'zhengshuyun-account-key-row' },
        createElement(Menu, {
          open, portal: true, align: 'start', minWidthFromAnchor: true, autoFocus: !loading,
          className: 'zhengshuyun-account-key-anchor',
          listClassName: 'zhengshuyun-account-key-menu',
          items: loading ? [{ type: 'label', id: 'loading', text: t('loading') }] : items,
          selectedId: current && keyId(current),
          anchor: createElement('button', {
            type: 'button',
            ref: keyTrigger,
            className: 'zhengshuyun-account-key-trigger',
            'aria-haspopup': 'menu',
            'aria-expanded': open,
            'aria-disabled': !!busy || keyLoading,
            onClick: () => {
              if (busy || keyLoading) return
              if (!open) reload()
              setOpen(!open)
            },
          },
            createElement('span', {
              className: 'zhengshuyun-account-key-name',
              'data-muted': switching || keyLoading || current === undefined,
            }, name),
            detail && createElement(Tag, { tone: selected?.status === 'expired' ? 'warning' : 'danger' }, detail),
            !switching && !keyLoading && limitedBalance !== undefined && createElement('span', {
              className: 'zhengshuyun-account-key-quota', title: t('keyBalance'),
            },
              createElement('span', null, t('keyBalance')),
              createElement('span', { className: 'zhengshuyun-account-key-amount' }, limitedBalance),
            ),
            !switching && !keyLoading && unlimited && !detail && createElement(Tag, { tone: 'outline' }, t('unlimitedKey')),
            createElement('span', { className: 'zhengshuyun-account-key-chevron', 'aria-hidden': true },
              createElement(IconChevronsUpDownOutlineRegular, { size: 14 })),
          ),
          onClose: () => setOpen(false),
          onSelect: id => { if (!busy && !loading) void select(id) },
        }),
        (view?.links?.keyUrl ?? manageKeyUrl) && createElement(Button, {
          variant: 'outline',
          onClick: () => openExternal(view?.links?.keyUrl ?? manageKeyUrl),
        }, t('manageKey')),
      ),
      switchError && !needsSignIn && createElement('div', {
        onFocus: () => setFeedbackFocused(true), onBlur: () => setFeedbackFocused(false),
      }, createElement(AccountAlert, {
        message: switchErrorText,
        action: switchError.status === 'timeout' && createElement(Button, {
          variant: 'outline', size: 'sm', disabled: !!busy,
          onClick: () => {
            keyTrigger.current?.focus()
            void select(switchError.id)
          },
        }, t('retry')),
      })),
      loadFailed && createElement(AccountAlert, {
        message: t('keyListFailed'),
        action: createElement(Button, { variant: 'outline', size: 'sm', onClick: reload, disabled: !!busy }, t('retry')),
      }),
      modelMessage && createElement(AccountAlert, {
        message: t(modelMessage),
        action: ['retry', 'key', 'no-models'].includes(view.modelStatus) && createElement(Button, {
          variant: 'outline', size: 'sm', disabled: !!busy,
          onClick: () => { void operations.retryModels() },
        }, t('retryModels')),
      }),
      needsSignIn && createElement(Modal, {
        open: true, title: t('reauthenticate'), closeLabel: t('close'), onClose: dismissSwitchError,
        description: t('reauthenticateKeySwitch'),
        footer: createElement(Button, {
          variant: 'primary', 'data-modal-autofocus': true,
          onClick: () => { dismissSwitchError(); void operations.reauthenticate() },
        }, t('reauthenticate')),
      }, createElement('div', { className: 'zhengshuyun-account-key-error' }, switchErrorText)),
    ),
  )
}
