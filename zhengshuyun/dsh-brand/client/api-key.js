/** API Key 列表、切换和模型状态。 */
import { createElement, useEffect, useRef, useState } from 'react'
import {
  Button, Menu, MenuGroup, Tag, IconChevronDownOutlineRegular, IconChevronRightOutlineRegular,
  IconCheckOutlineRegular, ICON_REGULAR_STROKE,
} from '@deepseek-ai/dsh-client-ui-primitives'
import { openExternal, AccountAlert } from './ui.js'

const keySwitchReasons = {
  key: 'switchKeyUnavailable', 'no-models': 'switchKeyNoModels',
  timeout: 'switchKeyTimeout',
}

function formatCurrency(value, currency) {
  return new Intl.NumberFormat(document.documentElement.lang || 'zh-CN', {
    style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(value)
}

/** 模型菜单入口和二级面板共用的注册键。 */
export const KEY_PANE = 'zhengshuyun-api-key'
const keyId = key => key.source === 'default' ? 'default' : `${key.source}:${key.id}`

function selectedKey(view) {
  return view.activeKey && view.keys?.find(key => keyId(key) === keyId(view.activeKey))
}

function keyName(view, t, selected = selectedKey(view)) {
  if (view.activeKey?.source === 'default') return t('defaultKey')
  if (!view.activeKey) return view.loading ? t('loading') : t('noKey')
  return selected?.name ?? (view.loading ? t('loading') : t('unknownKey'))
}

function keyOptions(view, t) {
  const current = view.activeKey
  const keys = view.keys ?? []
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
  return { groups, label, selectedId: current && keyId(current), reason, quotaText }
}

async function switchKey(operations, choice, t) {
  const id = keyId(choice)
  try {
    const result = await operations.switchKey({ source: choice.source, id: choice.id })
    if (!result || result.status === 'signed-out') return
    if (result.switchStatus === 'ready') {
      void operations.refreshKeys()
      return
    }
    if (result.switchStatus === 'signed-out') {
      void operations.requestConfirmation('reauthenticate')
      return
    }
    const reason = result.switchMessage ?? t(keySwitchReasons[result.switchStatus] ?? 'switchKeyRetry')
    return { id, status: result.switchStatus, message: t('switchKeyFailed') + reason }
  } catch (_error) {
    return { id, message: t('switchKeyFailed') + t('switchKeyRetry') }
  }
}

function loginAction(reason, busy, operations, t, dismiss) {
  const cleanup = reason === 'cleanup-failed'
  let label = reason === 'expired' ? t('reauthenticate') : t('signInToCloud')
  if (cleanup) label = t('retryLogout')
  if (busy === 'login') label = t('signingIn')
  return {
    label,
    onClick: () => {
      dismiss()
      if (cleanup) void operations.retryLogout()
      else void operations.signIn()
    },
  }
}

/**
 * @param props - 桌面账号、密钥状态和模型菜单导航。
 * @returns 模型菜单中的登录或密钥切换入口。
 */
export function KeyMenuOption({ t, operations, useAccount, useAction, useKeys, locked, openPane, dismiss }) {
  const { status, signOutReason } = useAccount(value => value)
  const signedIn = status === 'credential-stored'
  const busy = useAction(action => action.busy)
  const view = useKeys(value => value)
  // 默认密钥可直接显示名称，其他密钥只在缺少列表时补取。
  const needName = signedIn && view.activeKey?.source !== 'default' && !view.keys
  useEffect(() => {
    if (needName && !busy) void operations.refreshKeys()
  }, [needName, busy, operations])
  if (status === 'loading') return null
  const login = signedIn ? undefined : loginAction(signOutReason, busy, operations, t, dismiss)
  const name = login?.label ?? (busy === 'key' ? t('switchingKey') : keyName(view, t))
  return createElement('div', { className: 'zhengshuyun-key-section' },
    createElement('button', {
      type: 'button', role: 'menuitem', className: 'zhengshuyun-key-row',
      'data-model-menu-pane': KEY_PANE, disabled: locked || !!busy,
      onClick: login?.onClick ?? (() => {
        void operations.refreshKeys()
        openPane({ key: KEY_PANE, title: t('apiKey') })
      }),
    }, t('apiKey'),
    createElement('span', { className: 'zhengshuyun-key-current', title: name }, name),
    createElement(IconChevronRightOutlineRegular, { size: 12, 'aria-hidden': true })),
  )
}

function ExternalLinkIcon() {
  return createElement('svg', {
    width: 14, height: 14, viewBox: '0 0 14 14', fill: 'none',
    'aria-hidden': true, strokeWidth: ICON_REGULAR_STROKE,
  }, createElement('path', {
    vectorEffect: 'non-scaling-stroke', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round',
    d: 'M6 2.5H3A1.5 1.5 0 0 0 1.5 4V11A1.5 1.5 0 0 0 3 12.5H10A1.5 1.5 0 0 0 11.5 11V8M6 8L12.5 1.5M8.5 1.5H12.5V5.5',
  }))
}

/**
 * @param props - 共享的密钥列表、账号操作与上游菜单控制。
 * @returns 供所有会话切换密钥的二级面板。
 */
export function KeyMenuPane({ t, operations, useKeys, useAction, useAccount, locked, dismiss, reportFailure }) {
  const view = useKeys(value => value)
  const busy = useAction(action => action.busy)
  const { status, signOutReason } = useAccount(value => value)
  const disabled = locked || !!busy
  if (status === 'signed-out') {
    const login = loginAction(signOutReason, busy, operations, t, dismiss)
    return createElement('button', {
      type: 'button', className: 'zhengshuyun-key-row', disabled, autoFocus: true, onClick: login.onClick,
    }, login.label)
  }
  if (status === 'loading' || view.loading) return createElement('p', { className: 'zhengshuyun-key-note', role: 'status' }, t('loading'))
  const { groups, label, selectedId } = keyOptions(view, t)
  const manageUrl = view.links?.keyUrl

  async function choose(key) {
    dismiss()
    if (keyId(key) === selectedId) return
    const error = await switchKey(operations, key, t)
    if (error) reportFailure(error.message)
  }

  return createElement('div', { role: 'menu', className: 'zhengshuyun-key-menu', 'aria-label': t('apiKey') },
    view.loadFailed
      ? createElement(AccountAlert, {
        message: t('keyListFailed'),
        action: createElement(Button, {
          variant: 'outline', size: 'sm', role: 'menuitem', disabled, onClick: operations.refreshKeys,
        }, t('retry')),
      })
      : groups.map(group => createElement(MenuGroup, { key: group.id, label: group.label },
        group.keys.map(key => {
          const id = keyId(key)
          const checked = id === selectedId
          return createElement('button', {
            key: id, type: 'button', role: 'menuitemradio', 'aria-checked': checked,
            className: 'zhengshuyun-key-row', autoFocus: checked,
            disabled: disabled || key.status !== 'ready', onClick: () => { void choose(key) },
          }, label(key), checked && createElement(IconCheckOutlineRegular, { size: 14, 'aria-hidden': true }))
        }),
      )),
    manageUrl && createElement('div', { className: 'zhengshuyun-key-section' },
      createElement('button', {
        type: 'button', role: 'menuitem', className: 'zhengshuyun-key-row', disabled,
        onClick: () => { dismiss(); openExternal(manageUrl) },
      }, t('manageKey'), createElement(ExternalLinkIcon)),
    ),
  )
}

/**
 * @param props - 账号操作、共享密钥列表、管理地址和忙碌状态。
 * @returns 账号页的密钥选择器和模型可用性提示。
 */
export function KeyCard({ t, operations, busy, manageKeyUrl, useKeys }) {
  const view = useKeys(value => value)
  const [open, setOpen] = useState(false)
  const [switchError, setSwitchError] = useState()
  const [feedbackFocused, setFeedbackFocused] = useState(false)
  const keyTrigger = useRef(null)
  const refreshing = busy === 'retry' || busy === 'login' || busy === 'logout'
  useEffect(() => {
    if (!refreshing) void operations.refreshKeys()
  }, [refreshing, operations])

  useEffect(() => {
    if (switchError === undefined || feedbackFocused) return
    const timer = setTimeout(() => setSwitchError(undefined), 5_000)
    return () => clearTimeout(timer)
  }, [switchError, feedbackFocused])

  const { groups, label, selectedId, reason, quotaText } = keyOptions(view, t)
  const items = []
  for (const group of groups) {
    items.push({ type: 'label', id: group.id, text: group.label })
    items.push(...group.keys.map(key => ({ id: keyId(key), label: label(key), disabled: key.status !== 'ready' })))
  }

  async function select(id) {
    setOpen(false)
    setSwitchError(undefined)
    setFeedbackFocused(false)
    const choice = groups.flatMap(group => group.keys).find(key => keyId(key) === id)
    if (!choice || choice.status !== 'ready' || selectedId === id) return
    setSwitchError(await switchKey(operations, choice, t))
  }

  const { loading, loadFailed } = view
  const keyLoading = !view.keys && loading
  const switching = busy === 'key'
  const selected = selectedKey(view)
  const name = switching ? t('switchingKey') : keyName(view, t, selected)
  const detail = reason(selected)
  const balance = selected?.id === view.activeKey?.id ? quotaText(selected) : undefined
  const showBalance = !switching && !keyLoading && balance !== undefined && (!detail || selected?.quotaBalance !== null)
  const modelMessage = {
    retry: 'modelRetry', key: 'selectedKeyUnavailable', 'no-models': 'noModels',
    balance: 'modelBalance', quota: 'modelQuota', 'select-model': 'selectModel',
  }[view.modelStatus]
  return createElement('div', { className: 'zhengshuyun-account-group' },
    createElement('h3', { className: 'zhengshuyun-account-group-title' }, t('apiKey')),
    createElement('div', { className: 'zhengshuyun-account-card' },
      createElement('div', { className: 'zhengshuyun-account-key-row' },
        createElement('div', { className: 'zhengshuyun-account-identity zhengshuyun-account-key-info', 'aria-live': 'polite' },
          createElement('div', {
            className: 'zhengshuyun-account-title zhengshuyun-account-key-name',
            'data-muted': switching || keyLoading || !view.activeKey,
          }, name, detail && createElement(Tag, { tone: selected.status === 'expired' ? 'warning' : 'danger' }, detail)),
          showBalance && createElement('div', { className: 'zhengshuyun-account-contact' },
            t('keyBalance'), ' ', createElement('span', { className: 'zhengshuyun-account-key-amount' }, balance),
          ),
        ),
        createElement('div', { className: 'zhengshuyun-account-key-actions' },
          createElement(Menu, {
            open, portal: true, align: 'end', autoFocus: !loading,
            listClassName: 'zhengshuyun-account-key-menu',
            items: loading ? [{ type: 'label', id: 'loading', text: t('loading') }] : items,
            selectedId,
            anchor: createElement(Button, {
              variant: 'outline',
              ref: keyTrigger,
              className: 'zhengshuyun-account-key-trigger',
              'aria-haspopup': 'menu',
              'aria-expanded': open,
              'aria-disabled': !!busy || keyLoading,
              onClick: () => {
                if (busy || keyLoading) return
                if (!open) void operations.refreshKeys()
                setOpen(!open)
              },
            }, t('switchKey'), createElement(IconChevronDownOutlineRegular, { size: 14, 'aria-hidden': true })),
            onClose: () => setOpen(false),
            onSelect: id => { if (!busy && !loading) void select(id) },
          }),
          (view.links?.keyUrl ?? manageKeyUrl) && createElement(Button, {
            variant: 'outline',
            onClick: () => openExternal(view.links?.keyUrl ?? manageKeyUrl),
          }, t('manageKey')),
        ),
      ),
      switchError && createElement('div', {
        onFocus: () => setFeedbackFocused(true), onBlur: () => setFeedbackFocused(false),
      }, createElement(AccountAlert, {
        message: switchError.message,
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
        action: createElement(Button, { variant: 'outline', size: 'sm', onClick: operations.refreshKeys, disabled: !!busy }, t('retry')),
      }),
      modelMessage && createElement(AccountAlert, {
        message: t(modelMessage),
        action: ['retry', 'key', 'no-models'].includes(view.modelStatus) && createElement(Button, {
          variant: 'outline', size: 'sm', disabled: !!busy,
          onClick: () => { void operations.retryModels() },
        }, t('retryModels')),
      }),
    ),
  )
}
