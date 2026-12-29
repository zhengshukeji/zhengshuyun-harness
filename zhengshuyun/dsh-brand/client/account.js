/** 账号菜单、登录弹窗、个人资料和钱包。 */
import { createElement, Fragment, useEffect, useRef, useState } from 'react'
import {
  Button, Menu, Modal, Toast,
  Tooltip, ICON_REGULAR_STROKE, IconInfoOutlineRegular, IconRefreshOutlineRegular,
  IconQuestionOutlineRegular, IconSettingsOutlineRegular, IconUserOutlineRegular, IconUserOutlineMedium,
  IconUsersOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives'
import { requestAccount } from './account-operations.js'
import { KeyCard } from './api-key.js'
import { accountLocale } from './locales.js'
import { openExternal, AccountAlert } from './ui.js'

const referralUrl = 'https://zhengshuyun.com/console/referral'
const docsUrl = 'https://zhengshuyun.com/docs'
const contactUrl = 'https://zhengshuyun.com/contact'
const aboutUrl = 'https://zhengshuyun.com/about'

/** @param ctx - 桌面账号插件上下文。只替换整数云的失败提示，保留原始错误码、详情和会话记录。 */
export function registerAccountErrors(ctx) {
  const name = 'conversation.chat.node'
  const accountText = ctx.locale.bind(accountLocale)
  ctx.slots.inject(name, function* () {
    let original
    let dispose
    function sync() {
      const entry = ctx.slots.entries(name).find(item =>
        item.options.key === 'turn-error' && item.locale === 'chat' && (item.options.priority ?? 0) === 0)
      if (original === entry) return
      original = entry
      dispose?.()
      dispose = entry && ctx.slots.register({
        name, key: 'turn-error', locale: 'chat', priority: -1,
      }, function AccountError(props) {
        const { code } = props.node.data
        if (code !== 'zhengshuyun/invalid_api_key' && code !== 'ACCOUNT_QUOTA') return createElement(entry.component, props)
        const message = accountText(code === 'ACCOUNT_QUOTA' ? 'quotaFailure' : 'selectedKeyUnavailable')
        const t = (key, params) => key === 'message.failureWithAction' ? message : props.t(key, params)
        return createElement(entry.component, { ...props, t })
      })
    }
    yield ctx.slots.subscribe(name, sync)
    yield () => dispose?.()
    sync()
  })
}

function AccountAvatar({ account, size }) {
  const [failedUrl, setFailedUrl] = useState()
  const url = account?.avatarUrl
  return url && url !== failedUrl
    ? createElement('img', { src: url, alt: '', referrerPolicy: 'no-referrer', onError: () => setFailedUrl(url) })
    : createElement(IconUserOutlineMedium, { size })
}

function AccountDialogs({ action, operations, t }) {
  const { confirmation, running, busy, attempt, error } = action
  if (confirmation !== undefined) {
    const [label, description] = {
      logout: ['signOut', 'confirmSignOut'],
      switch: ['switchAccount', 'confirmSwitch'],
      reauthenticate: ['reauthenticate', 'reauthenticateKeySwitch'],
    }[confirmation]
    const impact = running === false ? '' : t(running ? 'tasksRunning' : 'tasksUnknown')
    return createElement(Modal, {
      open: true, title: t(label), closeLabel: t('close'), onClose: operations.dismiss,
      description: impact ? `${t(description)} ${impact}` : t(description),
      footer: createElement('div', { className: 'zhengshuyun-account-actions' },
        createElement(Button, { variant: 'outline', disabled: busy, 'data-modal-autofocus': true, onClick: operations.dismiss }, t('cancel')),
        createElement(Button, {
          variant: 'outline', className: confirmation === 'logout' ? 'zhengshuyun-account-danger' : undefined,
          disabled: busy, onClick: operations.confirm,
        }, t(label)),
      ),
    }, error && createElement('span', { role: 'alert' }, t(error)))
  }
  if (busy === 'login') {
    return createElement(Modal, {
      open: true, title: t('signingIn'), closeLabel: t('close'), onClose: operations.cancel,
      footer: createElement('div', { className: 'zhengshuyun-account-actions' },
        attempt?.authorizeUrl && createElement(Button, { variant: 'outline', onClick: () => openExternal(attempt.authorizeUrl) }, t('openLogin')),
        createElement(Button, { variant: 'outline', disabled: !attempt?.id, onClick: operations.cancel }, t('cancelLogin')),
      ),
    }, error && createElement('span', { role: 'alert' }, t(error)))
  }
  return error ? createElement(Toast, { text: t(error), onDone: operations.dismiss }) : null
}

/**
 * @param props - 上游额度提示、整数云账号状态和设置入口。
 * @returns 仅为当前仍有额度问题的账号提供对应的恢复操作。
 */
export function AccountQuotaNotice({ matched, useAccount, openAccount, t }) {
  const { dismiss } = matched
  const signedOut = useAccount(view => view.status === 'signed-out')
  const [issue, setIssue] = useState()
  useEffect(() => {
    if (signedOut) return dismiss()
    const controller = new AbortController()
    const { signal } = controller
    requestAccount('', { signal }).then(({ modelStatus, links }) => {
      if (signal.aborted) return
      if (modelStatus === 'balance' && links?.topUpUrl) setIssue({ topUpUrl: links.topUpUrl })
      else if (modelStatus === 'quota') setIssue({ key: true })
      else dismiss()
    }).catch(() => {
      if (!signal.aborted) setIssue({ failed: true })
    })
    return () => controller.abort()
  }, [signedOut, dismiss])
  if (!issue || signedOut) return null
  if (issue.failed) return createElement(Toast, { text: t('quotaFailure'), onDone: dismiss })
  return createElement(Modal, {
    open: true, title: t('quotaTitle'), closeLabel: t('close'), onClose: dismiss,
    description: t(issue.key ? 'modelQuota' : 'modelBalance'),
    footer: createElement('div', { className: 'zhengshuyun-account-actions' },
      createElement(Button, { variant: 'outline', onClick: dismiss }, t('cancel')),
      createElement(Button, {
        variant: 'primary',
        onClick: () => {
          dismiss()
          if (issue.key) openAccount()
          else openExternal(issue.topUpUrl)
        },
      }, t(issue.key ? 'switchKey' : 'topUp')),
    ),
  })
}

/**
 * @param props - 侧栏状态、账号操作和更新提示。
 * @returns 账号菜单及展开侧栏的更新入口。
 */
export function AccountLauncher({ wide, settingsOpen, settingsShortcut, openSettings, operations, openUpdateCheck, useAccount, useAction, t }) {
  const view = useAccount(value => value)
  const action = useAction(value => value)
  const signedIn = view.status === 'credential-stored'
  const [open, setOpen] = useState(false)
  const [updateCheckError, setUpdateCheckError] = useState(0)
  const [showExpiry, setShowExpiry] = useState(false)
  useEffect(() => { setShowExpiry(view.signOutReason === 'expired') }, [view.signOutReason])
  const trigger = useRef(null)
  const settingsWasOpen = useRef(false)
  useEffect(() => {
    if (settingsOpen && !settingsWasOpen.current) void operations.refreshAccount()
    settingsWasOpen.current = settingsOpen
  }, [operations, settingsOpen])

  const triggerLabel = view.status === 'loading'
    ? ''
    : signedIn
      ? (view.account?.name ?? (view.profileFailed ? t('signedIn') : ''))
      : t('signedOut')
  const triggerButton = createElement('button', {
    ref: trigger, type: 'button', className: 'zhengshuyun-account-trigger',
    'data-collapsed': !wide, 'data-signed-in': signedIn,
    'aria-label': triggerLabel || t('menu'), 'aria-haspopup': 'menu', 'aria-expanded': open,
    onClick: () => {
      if (!open) void operations.refreshAccount()
      setOpen(value => !value)
    },
  }, createElement('span', { className: 'zhengshuyun-account-trigger-avatar', 'aria-hidden': true },
    createElement(AccountAvatar, { account: signedIn ? view.account : undefined, size: 16 })),
  wide && createElement('span', { className: 'zhengshuyun-account-trigger-label' }, triggerLabel))
  const anchor = createElement(Tooltip, {
    disabled: wide || open, label: triggerLabel || t('menu'), side: 'right', portal: true,
  }, triggerButton)
  return createElement('div', { className: 'zhengshuyun-account-launcher', 'data-inset': wide },
    createElement(Menu, {
      open, side: 'top', portal: true, autoFocus: true, className: 'zhengshuyun-account-menu-anchor',
      anchor,
      items: [
        { id: 'account', label: t('nav'), icon: createElement(IconUserOutlineRegular, { size: 14 }) },
        { id: 'settings', label: t('settings'), icon: createElement(IconSettingsOutlineRegular, { size: 14 }),
          ...(settingsShortcut === undefined ? {} : { shortcut: settingsShortcut }) },
        ...(openUpdateCheck !== undefined
          ? [{ id: 'check-updates', label: t('checkUpdates'), icon: createElement(IconRefreshOutlineRegular, { size: 14 }) }]
          : []),
        { type: 'separator', id: 'links-separator' },
        { id: 'referral', label: t('referral'), icon: createElement(GiftIcon) },
        { id: 'help-docs', label: t('helpDocs'), icon: createElement(IconQuestionOutlineRegular, { size: 14 }) },
        { id: 'contact-support', label: t('contactSupport'), icon: createElement(IconUsersOutlineRegular, { size: 14 }) },
        { id: 'about-us', label: t('aboutUs'), icon: createElement(IconInfoOutlineRegular, { size: 14 }) },
        { type: 'separator', id: 'auth-separator' },
        ...(signedIn
          ? [{ id: 'signout', label: t('signOut'), icon: createElement(LogoutIcon), danger: true, disabled: !!action.busy }]
          : [{ id: 'signin', label: t('signIn'), icon: createElement(LoginIcon), disabled: !!action.busy }]),
      ],
      onClose: () => setOpen(false),
      onSelect: id => {
        setOpen(false)
        trigger.current?.focus()
        if (id === 'account') openSettings('account')
        else if (id === 'settings') openSettings('general')
        else if (id === 'check-updates') {
          void openUpdateCheck().catch(() => { setUpdateCheckError(seq => seq + 1) })
        }
        else if (id === 'referral') openExternal(referralUrl)
        else if (id === 'help-docs') openExternal(docsUrl)
        else if (id === 'contact-support') openExternal(contactUrl)
        else if (id === 'about-us') openExternal(aboutUrl)
        else if (id === 'signin') void operations.signIn()
        else operations.requestConfirmation('logout')
      },
    }),
    createElement(AccountDialogs, { action, operations, t }),
    showExpiry && !signedIn && !action.busy && createElement(Toast, {
      text: t('sessionExpired'), onDone: () => setShowExpiry(false),
      actions: [{ label: t('reauthenticate'), onClick: () => { setShowExpiry(false); void operations.signIn() } }],
    }),
    updateCheckError > 0 && createElement(Toast, {
      key: updateCheckError, text: t('checkUpdatesFailed'), onDone: () => setUpdateCheckError(0),
    }),
  )
}

function GiftIcon() {
  return createElement('svg', {
    width: 14, height: 14, viewBox: '-.5 -.5 17 17', fill: 'none',
    'aria-hidden': true, strokeWidth: ICON_REGULAR_STROKE,
  }, createElement('path', {
    vectorEffect: 'non-scaling-stroke', stroke: 'currentColor', strokeLinejoin: 'round',
    d: 'M2 6.5H14V9H2V6.5ZM3 9V13.5C3 14.05 3.45 14.5 4 14.5H12C12.55 14.5 13 14.05 13 13.5V9M8 6.5V14.5M8 6.5C8 4.4 6.8 2.5 5.2 2.5C4.1 2.5 3.5 3.3 3.5 4.2C3.5 5.6 5.2 6.5 8 6.5ZM8 6.5C8 4.4 9.2 2.5 10.8 2.5C11.9 2.5 12.5 3.3 12.5 4.2C12.5 5.6 10.8 6.5 8 6.5Z',
  }))
}

function LoginIcon() {
  return createElement('svg', {
    width: 14, height: 14, viewBox: '-.5 -.5 17 17', fill: 'none',
    'aria-hidden': true, strokeWidth: ICON_REGULAR_STROKE,
  }, createElement('path', {
    vectorEffect: 'non-scaling-stroke', stroke: 'currentColor', strokeLinejoin: 'round',
    d: 'M10.5 1.5H13C13.83 1.5 14.5 2.17 14.5 3V13C14.5 13.83 13.83 14.5 13 14.5H10.5M1.5 8H11M7 4L11 8L7 12',
  }))
}

function LogoutIcon() {
  return createElement('svg', {
    width: 14, height: 14, viewBox: '-.5 -.5 17 17', fill: 'none',
    'aria-hidden': true, strokeWidth: ICON_REGULAR_STROKE,
  }, createElement('path', {
    vectorEffect: 'non-scaling-stroke', stroke: 'currentColor', strokeLinejoin: 'round',
    d: 'M5.5 1.5H3C2.17 1.5 1.5 2.17 1.5 3V13C1.5 13.83 2.17 14.5 3 14.5H5.5M5 8H14.5M10.5 4L14.5 8L10.5 12',
  }))
}

function renderHeroAmount(amount, currency) {
  return new Intl.NumberFormat(document.documentElement.lang || 'zh-CN', {
    style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).formatToParts(amount).map((part, index) =>
    part.type === 'currency'
      ? createElement('span', { key: index, className: 'zhengshuyun-account-currency' }, part.value)
      : createElement(Fragment, { key: index }, part.value))
}

/**
 * @param props - 账号与登录操作的状态和回调。
 * @returns 当前登录状态下的账号设置页。
 */
export function AccountSection({ t, operations, useAccount, useAction, useKeys }) {
  const view = useAccount(value => value)
  const action = useAction(value => value)
  const [snapshot, setSnapshot] = useState()
  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  const retry = () => setRevision(value => value + 1)
  const authBusy = action.busy === 'login' || action.busy === 'logout'

  useEffect(() => {
    if (view.status !== 'credential-stored' || authBusy) return
    const controller = new AbortController()
    const { signal } = controller
    setFailed(false)
    setSnapshot(undefined)
    requestAccount('?wallet', { signal }).then(value => {
      if (signal.aborted) return
      operations.syncAccount(value)
      setSnapshot(value)
    }).catch(() => {
      if (!signal.aborted) setFailed(true)
    })
    return () => { controller.abort() }
  }, [view.status, revision, authBusy, operations])

  const page = (...children) => createElement('section', { className: 'zhengshuyun-account', 'aria-label': t('nav') }, ...children)

  if (view.status === 'loading') {
    return page(
      createElement('div', { className: 'zhengshuyun-account-card', role: 'status', 'aria-label': t('loading') },
        createElement('div', { className: 'zhengshuyun-account-profile' },
          createElement('span', { className: 'zhengshuyun-account-avatar', 'aria-hidden': true }),
          createElement('div', { className: 'zhengshuyun-account-identity' },
            createElement('span', { className: 'zhengshuyun-account-skeleton zhengshuyun-account-skeleton-line' }),
          ),
        ),
      ),
    )
  }

  const signedOut = view.status !== 'credential-stored' || snapshot?.status === 'signed-out'
  if (signedOut) {
    const cleanup = view.signOutReason === 'cleanup-failed'
    const expired = view.signOutReason === 'expired'
    return page(
      createElement('div', { className: 'zhengshuyun-account-signed-out' },
        createElement('span', { className: 'zhengshuyun-account-signed-out-avatar', 'aria-hidden': true },
          createElement(IconUserOutlineMedium, { size: 22 })),
        createElement('div', { className: 'zhengshuyun-account-signed-out-copy' },
          createElement('div', { className: 'zhengshuyun-account-title' }, t(cleanup ? 'cleanupFailed' : expired ? 'switchKeySignedOut' : 'signedOut')),
          !cleanup && createElement('div', { className: 'zhengshuyun-account-contact' }, t('signInHint')),
        ),
        createElement(Button, {
          variant: 'primary', className: 'zhengshuyun-account-signed-out-cta',
          onClick: cleanup ? operations.retryLogout : operations.signIn, disabled: !!action.busy,
        }, t(cleanup ? 'retryLogout' : expired ? 'reauthenticate' : 'signIn')),
      ),
    )
  }

  const account = snapshot?.account ?? view.account
  const name = account?.name ?? (view.profileFailed ? t('signedIn') : undefined)
  const detail = account?.contact
  const profileCard = createElement('div', { className: 'zhengshuyun-account-card' },
    createElement('div', { className: 'zhengshuyun-account-profile' },
      createElement('span', { className: 'zhengshuyun-account-avatar', 'aria-hidden': true },
        createElement(AccountAvatar, { account, size: 20 })),
      createElement('div', { className: 'zhengshuyun-account-identity' },
        name !== undefined
          ? createElement('div', { className: 'zhengshuyun-account-title' }, name)
          : createElement('span', { className: 'zhengshuyun-account-skeleton zhengshuyun-account-skeleton-line', 'aria-label': t('loading') }),
        detail && createElement('div', { className: 'zhengshuyun-account-contact' }, detail),
      ),
      createElement('div', { className: 'zhengshuyun-account-profile-actions' },
        createElement(Button, {
          variant: 'outline',
          onClick: () => operations.requestConfirmation('switch'),
          disabled: !!action.busy,
        }, t('switchAccount')),
        createElement(Button, {
          variant: 'outline',
          className: 'zhengshuyun-account-danger-outline',
          disabled: !!action.busy,
          onClick: () => operations.requestConfirmation('logout'),
        }, t('signOut')),
      ),
    ),
  )

  const links = snapshot?.links
  const wallet = snapshot?.wallet

  const walletCard = createElement('div', { className: 'zhengshuyun-account-group' },
    createElement('h3', { className: 'zhengshuyun-account-group-title' }, t('accountBalance')),
    createElement('div', { className: 'zhengshuyun-account-card' },
      createElement('div', { className: 'zhengshuyun-account-wallet-row' },
        !failed && snapshot === undefined
          ? createElement('span', { className: 'zhengshuyun-account-skeleton', role: 'status', 'aria-label': t('loading') })
          : failed || wallet == null
            ? createElement('span', { className: 'zhengshuyun-account-amount', 'data-empty': 'true' }, '—')
            : createElement('span', { className: 'zhengshuyun-account-amount' },
              renderHeroAmount(wallet.availableAmount, wallet.currency)),
        links && createElement('div', { className: 'zhengshuyun-account-wallet-actions' },
          createElement(Button, { variant: 'outline', onClick: () => openExternal(links.usageUrl) }, t('usage')),
          createElement(Button, { variant: 'primary', className: 'zhengshuyun-account-topup', onClick: () => openExternal(links.topUpUrl) }, t('topUp')),
        ),
      ),
      failed && createElement(AccountAlert, {
        message: t('accountUnavailable'),
        action: createElement(Button, { variant: 'outline', size: 'sm', onClick: retry }, t('retry')),
      }),
      !failed && snapshot !== undefined && wallet === null && createElement(AccountAlert, {
        message: t('walletUnavailable'),
        action: createElement(Button, { variant: 'outline', size: 'sm', onClick: retry }, t('retry')),
      }),
    ),
  )

  const keyCard = createElement(KeyCard, {
    t, operations, busy: action.busy, useKeys,
    manageKeyUrl: links?.keyUrl,
  })

  return page(profileCard, walletCard, keyCard)
}
