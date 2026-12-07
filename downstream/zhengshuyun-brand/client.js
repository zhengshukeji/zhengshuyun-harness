/** 在工作区保留原有布局，只替换品牌所在的插槽。 */
window.__ModuleLoader__.load({
  id: '@zhengshuyun/dsh-brand',
  meta() {
    return {
      stylesheets: {
        'brand.css': {
          text: () => `
            .zhengshuyun-brand-text { white-space: nowrap; font-weight: 500; }
            .zhengshuyun-brand-mark { display: block; flex: none; }
            .zhengshuyun-sidebar-brand {
              display: inline-flex;
              align-items: center;
              gap: 7px;
              height: 24px;
              margin-inline-start: 2px;
            }
            .zhengshuyun-brand-wordmark { display: block; flex: none; }
            .zhengshuyun-brand-badge {
              display: inline-flex;
              align-items: center;
              flex: none;
              box-sizing: border-box;
              height: 18px;
              padding: 0 4.5px 0 5.5px;
              border: 1px solid var(--dsw-alias-border-l2);
              border-radius: var(--dsw-radius-xs);
              background: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent);
              color: var(--dsw-alias-label-secondary);
              font-size: 10px;
              font-weight: 500;
              line-height: 1;
              letter-spacing: 0.06em;
              white-space: nowrap;
            }
            .zhengshuyun-home-title {
              display: none;
              font-size: clamp(22px, 2.5vw, 28px);
              font-weight: 500;
              line-height: 1.3;
              text-align: center;
              text-wrap: balance;
            }
            /* 默认标题带有预览徽标。只替换默认标题，保留工作流自带的标题。 */
            [data-conversation-region='composer'] div:has(
              > span > [data-slot='conversation.hero.brand.mark'] .zhengshuyun-home-title
            ):has(> span > span + span) {
              & > span + span, & .zhengshuyun-brand-text { display: none; }
              & > span:first-child { max-width: 100%; }
              & .zhengshuyun-home-title { display: block; }
            }
            .zhengshuyun-account-launcher { flex: 1; min-width: 0; }
            .zhengshuyun-account-launcher[data-inset='true'] { margin-inline: 2px; }
            .zhengshuyun-account-menu-anchor { width: 100%; }
            .zhengshuyun-account-trigger {
              user-select: none;
              display: flex;
              align-items: center;
              gap: 8px;
              box-sizing: border-box;
              width: 100%;
              height: 44px;
              padding: 6px;
              border: 0;
              border-radius: var(--dsw-radius-md);
              background: transparent;
              color: var(--dsw-alias-label-primary);
              font: inherit;
              font-size: 14px;
              line-height: 20px;
              text-align: left;
              cursor: pointer;
            }
            .zhengshuyun-account-trigger[data-collapsed='true'] {
              justify-content: center;
              gap: 0;
              width: 36px;
              height: 36px;
              padding: 0;
            }
            @media (hover: hover) {
              .zhengshuyun-account-trigger:hover { background-color: var(--dsw-alias-interactive-bg-hover); }
            }
            .zhengshuyun-account-trigger[aria-expanded='true'] {
              background-color: var(--dsw-alias-interactive-bg-hover);
            }
            .zhengshuyun-account-trigger:focus-visible {
              outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
              outline-offset: -2px;
            }
            .zhengshuyun-account-trigger > svg { flex: none; }
            .zhengshuyun-account-trigger-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
            .zhengshuyun-account-trigger-avatar {
              display: flex;
              align-items: center;
              justify-content: center;
              flex: none;
              width: 24px;
              height: 24px;
              border-radius: 50%;
              corner-shape: round;
              color: var(--dsw-alias-label-tertiary);
              background: var(--dsw-alias-bg-skeleton);
            }
            .zhengshuyun-account {
              display: grid;
              gap: 16px;
              padding: 8px 0;
              color: var(--dsw-alias-label-primary);
              font-size: 13px;
              line-height: 22px;
            }
            .zhengshuyun-account-card {
              display: grid;
              gap: 8px;
              padding: 12px 16px;
              border: 0.5px solid var(--dsw-alias-settings-card-stroke);
              border-radius: var(--dsw-radius-xl);
              background: var(--dsw-alias-settings-card-fill);
            }
            .zhengshuyun-account-row {
              display: flex;
              align-items: center;
              justify-content: space-between;
              flex-wrap: wrap;
              gap: 4px 16px;
              min-width: 0;
            }
            .zhengshuyun-account-identity {
              display: flex;
              align-items: center;
              gap: 10px;
              min-width: 0;
              min-height: 44px;
            }
            .zhengshuyun-account-avatar {
              display: grid;
              place-items: center;
              flex: none;
              width: 32px;
              height: 32px;
              border-radius: 50%;
              corner-shape: round;
              overflow: hidden;
              background: var(--dsw-alias-bg-skeleton);
              color: var(--dsw-alias-label-tertiary);
            }
            .zhengshuyun-account-avatar img, .zhengshuyun-account-trigger-avatar img {
              display: block;
              width: 100%;
              height: 100%;
              border-radius: 50%;
              corner-shape: round;
              object-fit: cover;
            }
            .zhengshuyun-account-name { font-size: 14px; font-weight: 500; overflow-wrap: anywhere; }
            .zhengshuyun-account-contact { color: var(--dsw-alias-label-tertiary); }
            .zhengshuyun-account-key-detail {
              flex: 1 1 12rem;
              min-width: 0;
              max-width: 100%;
              overflow-wrap: anywhere;
              color: var(--dsw-alias-label-secondary);
            }
            .zhengshuyun-account-key-detail > .zhengshuyun-account-name { color: var(--dsw-alias-label-primary); }
            .zhengshuyun-account-key-menu { overflow-wrap: anywhere; }
            .zhengshuyun-account-key-option { display: block; white-space: normal; overflow-wrap: anywhere; }
            .zhengshuyun-account-key-meta { display: block; color: var(--dsw-alias-label-secondary); }
            .zhengshuyun-account-key-error {
              min-width: 0;
              overflow-wrap: anywhere;
            }
            .zhengshuyun-account-key-feedback {
              display: flex;
              flex-wrap: wrap;
              align-items: center;
              gap: 4px 8px;
              min-width: 0;
              text-align: start;
              font-size: 12px;
              line-height: 18px;
            }
            .zhengshuyun-account-key-error-title { font-weight: 500; }
            .zhengshuyun-account-balance { min-height: 40px; }
            .zhengshuyun-account-amount {
              margin-inline-start: auto;
              font-size: 18px;
              line-height: 28px;
              font-weight: 500;
              font-variant-numeric: tabular-nums;
              overflow-wrap: anywhere;
            }
            .zhengshuyun-account-actions {
              display: flex;
              justify-content: flex-end;
              flex-wrap: wrap;
              gap: 8px;
              margin-inline-start: auto;
            }
            button.zhengshuyun-account-danger { color: var(--dsw-alias-state-error-primary); }
          `,
        },
      },
    }
  },
  factory(require) {
    const { createElement, Fragment, useEffect, useRef, useState } = require('react')
    const { createSnapshotStore } = require('@deepseek-ai/dsh-client-store')
    const { Button, Menu, Modal, Toast, Tooltip, ICON_REGULAR_STROKE, IconSettingsOutlineRegular, IconUserOutlineRegular, IconUserOutlineMedium, IconUsersOutlineRegular } = require('@deepseek-ai/dsh-client-ui-primitives')
    const locale = 'zhengshuyunBrand'
    const messages = {
      zh: { name: '整数云', badge: 'HARNESS', homeTitle: '今天想做什么？' },
      en: { name: '整数云', badge: 'HARNESS', homeTitle: 'What would you like to do today?' },
    }
    const accountLocale = 'zhengshuyunAccount'
    const accountPath = '/api/zhengshuyun/account'
    const accountMessages = {
      zh: {
        menu: '账号菜单', settings: '设置', contactSupport: '联系客服', close: '关闭', cancel: '取消',
        nav: '账号', signIn: '登录', signingIn: '正在登录…', signInFailed: '登录未完成，请重试',
        signedIn: '已登录整数云', signedOut: '未登录', signInHint: '登录后可查看余额和用量',
        openLogin: '在浏览器中打开登录页',
        loading: '加载中…', accountUnavailable: '账号加载失败', walletUnavailable: '钱包余额加载失败',
        accountBalance: '账户余额',
        usage: '查询用量', topUp: '充值', retry: '重试',
        signOut: '退出登录', switchAccount: '切换账号', cancelLogin: '取消登录',
        confirmSignOut: '退出后，使用当前账号的整数云模型需要重新登录',
        confirmSwitch: '将先退出当前账号，再打开浏览器登录另一个账号',
        signOutFailed: '退出失败，请重试', cancelFailed: '取消登录失败，请重试',
        retryModels: '重试连接', manageKey: '管理 API 密钥',
        modelRetry: '整数云模型连接失败',
        apiKey: 'API 密钥', keyBalance: '密钥余额', unlimitedKey: '不限额', keyBalanceUnavailable: '暂不可用',
        switchKey: '选择密钥', switchingKey: '正在切换…',
        defaultKey: '默认密钥', ownedKeys: '我的密钥', assignedKeys: '他人分配',
        disabledKey: '已停用', expiredKey: '已过期', unknownKey: '已选密钥',
        keyListFailed: 'API 密钥列表加载失败', selectedKeyUnavailable: '当前 API 密钥不可用，请切换密钥',
        switchKeyFailed: '切换失败：', switchKeyRetry: '请重试',
        reauthenticate: '重新登录', reauthenticateKeySwitch: '重新登录会先退出当前账号，并打开浏览器',
        switchKeyUnavailable: '密钥不可用',
        switchKeyNoModels: '无可用的工具调用模型',
        switchKeySignedOut: '登录已失效', switchKeyTimeout: '请求超时',
      },
      en: {
        menu: 'Account menu', settings: 'Settings', contactSupport: 'Contact support', close: 'Close', cancel: 'Cancel',
        nav: 'Account', signIn: 'Sign in', signingIn: 'Signing in…', signInFailed: 'Sign-in did not complete. Try again.',
        signedIn: 'Signed in', signedOut: 'Signed out', signInHint: 'Sign in to view your balance and usage',
        openLogin: 'Open sign-in page in browser',
        loading: 'Loading…', accountUnavailable: 'Could not load the account', walletUnavailable: 'Could not load the wallet balance',
        accountBalance: 'Account balance',
        usage: 'View usage', topUp: 'Top up', retry: 'Retry',
        signOut: 'Sign out', switchAccount: 'Switch account', cancelLogin: 'Cancel sign-in',
        confirmSignOut: 'Sign back in to use this account’s Integer Cloud models again.',
        confirmSwitch: 'The app signs out of this account, then opens the browser to sign in to another account.',
        signOutFailed: 'Could not sign out. Try again.', cancelFailed: 'Could not cancel sign-in. Try again.',
        retryModels: 'Retry connection', manageKey: 'Manage API keys',
        modelRetry: 'Could not connect to Integer Cloud models',
        apiKey: 'API key', keyBalance: 'Key balance', unlimitedKey: 'Unlimited', keyBalanceUnavailable: 'Unavailable',
        switchKey: 'Choose key', switchingKey: 'Switching…',
        defaultKey: 'Default key', ownedKeys: 'My keys', assignedKeys: 'Assigned by others',
        disabledKey: 'Disabled', expiredKey: 'Expired', unknownKey: 'Selected key',
        keyListFailed: 'Could not load API keys', selectedKeyUnavailable: 'The current API key is unavailable. Switch keys to continue.',
        switchKeyFailed: 'Switch failed: ', switchKeyRetry: 'Try again.',
        reauthenticate: 'Sign in again', reauthenticateKeySwitch: 'The app signs out of this account and opens the browser.',
        switchKeyUnavailable: 'Key unavailable.',
        switchKeyNoModels: 'No models with tool support.',
        switchKeySignedOut: 'Sign-in expired.', switchKeyTimeout: 'Request timed out.',
      },
    }
    const keySwitchReasons = {
      key: 'switchKeyUnavailable', 'no-models': 'switchKeyNoModels',
      'signed-out': 'switchKeySignedOut', timeout: 'switchKeyTimeout',
    }

    async function requestAccount(query, init) {
      const response = await fetch(`${accountPath}${query}`, { ...init, redirect: 'error' })
      if (!response.ok) throw new Error(`整数云账号请求失败（${response.status}）`)
      return response.json()
    }

    /** 左下角和账号页共用同一份登录状态及操作。 */
    function createAccountOperations(accountView, action, signal) {
      let revision = 0
      let cancelling = false
      const waitForAttempt = id => requestAccount(`?wait=${encodeURIComponent(id)}`, { signal })

      function publish({ status, account }, profileFailed = false) {
        const nextAccount = status === 'credential-stored' ? account : undefined
        const failed = status === 'credential-stored' && nextAccount === undefined && profileFailed
        const current = accountView.getSnapshot()
        if (current.status === status && current.profileFailed === failed
          && current.account?.name === nextAccount?.name
          && current.account?.contact === nextAccount?.contact
          && current.account?.avatarUrl === nextAccount?.avatarUrl) return
        accountView.set({ status, account: nextAccount, profileFailed: failed })
      }

      async function refreshAccount(snapshot) {
        if (signal.aborted || action.getSnapshot().busy) return
        const current = ++revision
        try {
          let state = snapshot ?? await requestAccount('', { signal })
          if (signal.aborted || current !== revision) return
          // 凭据变更通知早于账号资料发布，等这次登录完成再取资料。
          if (state.attempt?.phase === 'committing') {
            state = await waitForAttempt(state.attempt.id)
            if (signal.aborted || current !== revision) return
          }
          if (state.status !== 'credential-stored' || state.account !== undefined) {
            publish(state)
            return
          }
          // 首次启动时服务端尚未加载账号资料，先保留已登录状态再补拉资料，避免重复闪切。
          publish({ status: 'credential-stored', account: accountView.getSnapshot().account })
          const profile = await requestAccount('?profile', { signal })
          if (!signal.aborted && current === revision) {
            publish(profile, profile.status === 'credential-stored' && profile.account === undefined)
          }
        } catch (error) {
          if (signal.aborted || current !== revision) return
          console.warn('整数云账号资料加载失败', error)
          const snapshot = accountView.getSnapshot()
          if (snapshot.status === 'credential-stored' && snapshot.account === undefined) {
            publish(snapshot, true)
          }
        }
      }

      function syncAccount(snapshot) {
        if (signal.aborted || action.getSnapshot().busy) return
        if (snapshot?.status === 'signed-out') {
          publish({ status: 'signed-out' })
        } else if (snapshot?.account !== undefined) {
          publish({ status: 'credential-stored', account: snapshot.account })
        }
      }

      async function run(busy, query, failure, confirmation) {
        if (signal.aborted || action.getSnapshot().busy) return
        revision += 1
        action.set({ busy, confirmation })
        try {
          let state = await requestAccount(query, { method: 'POST', signal })
          if (signal.aborted) return
          publish(state)
          if (busy === 'login') {
            const { attempt } = state
            if (attempt?.phase === 'waiting-browser' || attempt?.phase === 'exchanging' || attempt?.phase === 'committing') {
              action.set({ busy, attempt })
              if (attempt.phase === 'waiting-browser' && attempt.authorizeUrl) openExternal(attempt.authorizeUrl)
              state = await waitForAttempt(attempt.id)
              if (signal.aborted) return
              publish(state)
              if (state.attempt?.phase !== 'cancelled' && state.status !== 'credential-stored') throw new Error('Integer Cloud sign-in did not complete')
            } else if (state.status !== 'credential-stored') throw new Error('Integer Cloud sign-in did not start')
          }
          action.set({})
          if (busy === 'login' && state.status === 'credential-stored' && state.account === undefined) await refreshAccount(state)
        } catch (_error) {
          if (!signal.aborted) action.set({ error: failure, confirmation })
        }
      }

      return {
        refreshAccount,
        syncAccount,
        async switchKey(choice) {
          if (signal.aborted || action.getSnapshot().busy) return undefined
          action.set({ busy: 'key' })
          try {
            return await requestAccount('?key', {
              method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(choice),
            })
          } finally {
            if (!signal.aborted) action.set({})
          }
        },
        signIn: () => run('login', '', 'signInFailed'),
        reauthenticate: () => run('login', '?switch', 'signInFailed'),
        retryModels: () => run('retry', '?retry', 'modelRetry'),
        requestConfirmation: confirmation => {
          if (!action.getSnapshot().busy) action.set({ confirmation })
        },
        dismiss: () => {
          if (!action.getSnapshot().busy) action.set({})
        },
        confirm: () => {
          const { confirmation } = action.getSnapshot()
          if (confirmation === 'switch') return run('login', '?switch', 'signInFailed')
          if (confirmation === 'logout') return run('logout', '?logout', 'signOutFailed', confirmation)
        },
        async cancel() {
          const current = action.getSnapshot()
          if (current.busy !== 'login' || !current.attempt?.id || cancelling) return
          cancelling = true
          try {
            await requestAccount(`?cancel=${encodeURIComponent(current.attempt.id)}`, { method: 'POST', signal })
          } catch (_error) {
            if (!signal.aborted && action.getSnapshot().attempt === current.attempt) action.set({ ...current, error: 'cancelFailed' })
          } finally {
            cancelling = false
          }
        },
      }
    }

    function AccountAvatar({ account, size }) {
      const [failedUrl, setFailedUrl] = useState()
      const url = account?.avatarUrl
      return url && url !== failedUrl
        ? createElement('img', { src: url, alt: '', referrerPolicy: 'no-referrer', onError: () => setFailedUrl(url) })
        : createElement(IconUserOutlineMedium, { size })
    }

    function AccountDialogs({ action, operations, t }) {
      const { confirmation, busy, attempt, error } = action
      if (confirmation !== undefined) {
        const switching = confirmation === 'switch'
        const label = switching ? 'switchAccount' : 'signOut'
        return createElement(Modal, {
          open: true, title: t(label), closeLabel: t('close'), onClose: operations.dismiss,
          description: t(switching ? 'confirmSwitch' : 'confirmSignOut'),
          footer: createElement('div', { className: 'zhengshuyun-account-actions' },
            createElement(Button, { variant: 'outline', disabled: busy, 'data-modal-autofocus': true, onClick: operations.dismiss }, t('cancel')),
            createElement(Button, {
              variant: 'outline', className: switching ? undefined : 'zhengshuyun-account-danger',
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

    function openExternal(url) {
      window.open(url, '_blank', 'noopener,noreferrer')
    }

    function AccountLauncher({ wide, settingsOpen, settingsShortcut, openSettings, operations, useAccount, useAction, t }) {
      const view = useAccount(value => value)
      const action = useAction(value => value)
      const signedIn = view.status === 'credential-stored'
      const [open, setOpen] = useState(false)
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
            { id: 'contact-support', label: t('contactSupport'), icon: createElement(IconUsersOutlineRegular, { size: 14 }) },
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
            else if (id === 'contact-support') openExternal('https://zhengshuyun.com/contact')
            else if (id === 'signin') void operations.signIn()
            else operations.requestConfirmation('logout')
          },
        }),
        createElement(AccountDialogs, { action, operations, t }),
      )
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

    function KeyCard({ t, operations, busy, walletModelStatus, onKeySwitched }) {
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
          setView(previous => ({ ...previous, ...result, keys: result.keys ?? previous?.keys }))
          setLoadFailed(result.keyOptionsStatus !== 'ready')
        }).catch(() => {
          if (!signal.aborted) setLoadFailed(true)
        }).finally(() => {
          if (!signal.aborted) setLoading(false)
        })
        return () => controller.abort()
      }, [revision, refreshing, authBusy])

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
      const label = key => {
        const detail = reason(key)
        return createElement('span', { className: 'zhengshuyun-account-key-option' },
          key.name,
          detail && createElement('span', { className: 'zhengshuyun-account-key-meta' }, detail),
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
            onKeySwitched(result.modelStatus)
            reload()
          } else {
            setSwitchError({ id, message: result?.switchMessage, status: result?.switchStatus })
          }
        } catch (_error) {
          setSwitchError({ id })
        }
      }

      const keyUnavailable = view?.modelStatus === 'key' || walletModelStatus === 'key'
      const keyLoading = view === undefined && loading
      const quotaBalance = selected?.id === current?.id ? selected?.quotaBalance : undefined
      const limited = typeof quotaBalance === 'string'
      const balance = limited
        ? new Intl.NumberFormat(document.documentElement.lang || 'zh-CN', {
          style: 'currency', currency: 'CNY', maximumFractionDigits: 10,
        }).format(quotaBalance)
        : t(quotaBalance === null ? 'unlimitedKey' : loading ? 'loading' : 'keyBalanceUnavailable')
      const switchErrorText = switchError
        && t('switchKeyFailed') + (switchError.message ?? t(keySwitchReasons[switchError.status] ?? 'switchKeyRetry'))
      const dismissSwitchError = () => setSwitchError(undefined)
      return createElement('div', { className: 'zhengshuyun-account-card' },
        createElement('div', { className: 'zhengshuyun-account-row' },
          createElement('div', { className: 'zhengshuyun-account-key-detail' },
            createElement('div', { className: 'zhengshuyun-account-name' }, t('apiKey')),
            current !== undefined && createElement('div', null, title),
            reason(selected) && createElement('div', null, reason(selected)),
          ),
          createElement('div', { className: 'zhengshuyun-account-actions' },
            createElement(Menu, {
              open, portal: true, align: 'end', autoFocus: !loading, listClassName: 'zhengshuyun-account-key-menu',
              items: loading ? [{ type: 'label', id: 'loading', text: t('loading') }] : items,
              selectedId: current && keyId(current),
              anchor: createElement(Button, {
                ref: keyTrigger, variant: 'outline', 'aria-haspopup': 'menu', 'aria-expanded': open,
                'aria-disabled': !!busy || keyLoading,
                onClick: () => {
                  if (busy || keyLoading) return
                  if (!open) reload()
                  setOpen(!open)
                },
              }, t(busy === 'key' ? 'switchingKey' : 'switchKey')),
              onClose: () => setOpen(false), onSelect: id => { if (!busy && !loading) void select(id) },
            }),
          ),
        ),
        current !== undefined && createElement('div', { className: 'zhengshuyun-account-row zhengshuyun-account-balance' },
          createElement('span', null, t('keyBalance')),
          createElement('span', { className: limited ? 'zhengshuyun-account-amount' : undefined }, balance),
        ),
        switchError && !needsSignIn && createElement('div', {
          className: 'zhengshuyun-account-key-feedback',
          onFocus: () => setFeedbackFocused(true), onBlur: () => setFeedbackFocused(false),
        },
          createElement('div', { role: 'status', className: 'zhengshuyun-account-key-error' }, switchErrorText),
          switchError.status === 'timeout' && createElement(Button, {
            size: 'sm', variant: 'outline', disabled: !!busy,
            onClick: () => {
              keyTrigger.current?.focus()
              void select(switchError.id)
            },
          }, t('retry')),
        ),
        keyLoading && createElement('div', { role: 'status' }, t('loading')),
        loadFailed && createElement('div', { className: 'zhengshuyun-account-row' },
          createElement('span', { role: 'status' }, t('keyListFailed')),
          createElement(Button, { variant: 'outline', onClick: reload, disabled: !!busy }, t('retry')),
        ),
        needsSignIn && createElement(Modal, {
          open: true, title: t('reauthenticate'), closeLabel: t('close'), onClose: dismissSwitchError,
          description: t('reauthenticateKeySwitch'),
          footer: createElement(Button, {
            variant: 'primary', 'data-modal-autofocus': true,
            onClick: () => { dismissSwitchError(); void operations.reauthenticate() },
          }, t('reauthenticate')),
        }, createElement('div', { className: 'zhengshuyun-account-key-error' }, switchErrorText)),
        keyUnavailable && createElement('div', {
          role: 'status', className: 'zhengshuyun-account-key-error-title',
        }, t('selectedKeyUnavailable')),
      )
    }

    function AccountSection({ t, operations, useAccount, useAction }) {
      const view = useAccount(value => value)
      const action = useAction(value => value)
      const [snapshot, setSnapshot] = useState()
      const [failed, setFailed] = useState(false)
      const [revision, setRevision] = useState(0)
      const retry = () => setRevision(value => value + 1)
      const authBusy = action.busy === 'login' || action.busy === 'logout'
      const retryingModels = action.busy === 'retry'

      useEffect(() => {
        if (view.status !== 'credential-stored' || authBusy || retryingModels) return
        const controller = new AbortController()
        const { signal } = controller
        setFailed(false)
        setSnapshot(undefined)
        requestAccount('?wallet', { signal }).then(value => {
          if (signal.aborted) return
          operations.syncAccount(value)
          setSnapshot(value)
          if (value.modelStatus === 'connecting') {
            return requestAccount('?models', { signal }).then(result => {
              if (!signal.aborted) setSnapshot({ ...value, modelStatus: result.modelStatus })
            })
          }
        }).catch(() => {
          if (!signal.aborted) setFailed(true)
        })
        return () => { controller.abort() }
      }, [view.status, revision, authBusy, retryingModels, operations])

      const card = (...children) => createElement('div', { className: 'zhengshuyun-account-card' }, ...children)
      const section = (...children) => createElement('section', { className: 'zhengshuyun-account', 'aria-label': t('nav') }, ...children)
      const row = (...children) => createElement('div', { className: 'zhengshuyun-account-row' }, ...children)
      const actions = (...children) => createElement('div', { className: 'zhengshuyun-account-actions' }, ...children)
      const button = (label, onClick, props) => createElement(Button, { variant: 'outline', onClick, ...props }, t(label))
      const error = label => row(createElement('span', { role: 'status' }, t(label)), button('retry', retry))
      if (view.status === 'loading') {
        return section(card(row(createElement('span', { role: 'status' }, t('loading')))))
      }

      const signedOut = view.status !== 'credential-stored' || snapshot?.status === 'signed-out'
      const account = signedOut ? undefined : snapshot?.account ?? view.account
      const name = signedOut ? t('signedOut') : account?.name
      const detail = signedOut ? t('signInHint') : account?.contact
      const identity = card(row(
        createElement('div', { className: 'zhengshuyun-account-identity' },
          createElement('span', { className: 'zhengshuyun-account-avatar', 'aria-hidden': true },
            createElement(AccountAvatar, { account, size: 16 })),
          createElement('div', null,
            createElement('div', { className: 'zhengshuyun-account-name' }, name),
            detail && createElement('div', { className: 'zhengshuyun-account-contact' }, detail),
          ),
        ),
        signedOut
          ? actions(button('signIn', operations.signIn, { variant: 'primary', disabled: !!action.busy }))
          : actions(
            button('switchAccount', () => operations.requestConfirmation('switch'), { disabled: !!action.busy }),
            button('signOut', () => operations.requestConfirmation('logout'), { disabled: !!action.busy, className: 'zhengshuyun-account-danger' }),
          ),
      ))
      if (signedOut) return section(identity)
      const keyCard = createElement(KeyCard, {
        t, operations, busy: action.busy, walletModelStatus: snapshot?.modelStatus,
        onKeySwitched: modelStatus => setSnapshot(value => value === undefined ? value : { ...value, modelStatus }),
      })
      if (failed) return section(identity, keyCard, card(error('accountUnavailable')))
      if (snapshot === undefined) return section(identity, keyCard, card(createElement('span', { role: 'status' }, t('loading'))))

      const { links, wallet, modelStatus } = snapshot
      const walletActions = actions(
        modelStatus === 'retry' && button('retryModels', () => { void operations.retryModels() }, { disabled: !!action.busy }),
        (modelStatus === 'key' || modelStatus === 'quota') && button('manageKey', () => openExternal(links.keyUrl)),
        button('usage', () => openExternal(links.usageUrl)),
        button('topUp', () => openExternal(links.topUpUrl), { variant: 'primary' }),
      )
      if (wallet === null) return section(identity, keyCard, card(error('walletUnavailable'), walletActions))

      const currency = new Intl.NumberFormat(document.documentElement.lang || 'zh-CN', { style: 'currency', currency: wallet.currency })
      return section(identity, keyCard, card(
        createElement('div', { className: 'zhengshuyun-account-row zhengshuyun-account-balance' },
          createElement('span', null, t('accountBalance')),
          createElement('span', { className: 'zhengshuyun-account-amount' }, currency.format(wallet.availableAmount)),
        ),
        walletActions,
      ))
    }

    // 侧栏使用官网同款字标与 HARNESS 徽标，与左侧实心图标保持视觉份量平衡。
    function SidebarBrandName({ t }) {
      return createElement('span', { className: 'zhengshuyun-sidebar-brand' },
        createElement('svg', {
          className: 'zhengshuyun-brand-wordmark',
          width: 54.35,
          height: 22,
          viewBox: '227 5 420 170',
          fill: 'currentColor',
          'aria-hidden': true,
        }, createElement('path', {
          d: 'M259.53 114.66L259.53 133.77L277.34 133.77L277.34 110.11L233.92 110.11L233.92 96.46L342.08 96.46L342.08 110.11L294.24 110.11L294.24 115.57L334.02 115.57L334.02 127.92L294.24 127.92L294.24 133.77L346.5 133.77L346.5 148.2L229.5 148.2L229.5 133.77L242.89 133.77L242.89 114.66L259.53 114.66ZM227.29 94.51Q234.05 85.28 235.35 75.27L249.39 75.27Q249 80.73 247.57 85.41Q246.14 90.09 243.15 94.51L227.29 94.51ZM229.63 34.06L252.9 34.06L252.9 29.9L268.76 29.9L268.76 34.06L290.73 34.06L290.73 47.97L268.76 47.97L268.76 50.83L288 50.83L288 73.45L268.24 73.45L268.37 94.51L253.29 94.51L253.29 73.45L232.1 73.45L232.1 50.83L252.9 50.83L252.9 47.97L229.63 47.97L229.63 34.06ZM253.68 64.35L253.68 59.8L246.01 59.8L246.01 64.35L253.68 64.35ZM275.26 64.35L275.26 59.8L267.59 59.8L267.59 64.35L275.26 64.35ZM285.53 75.27Q287.48 80.99 288.455 85.28Q289.43 89.57 289.82 93.99L276.17 93.99Q275.13 83.98 271.49 75.27L285.53 75.27ZM290.6 81.51Q301 79.3 308.15 74.62Q302.3 67.08 299.57 58.11Q295.02 60.58 291.25 61.75L291.25 45.89Q294.89 43.94 297.555 40.625Q300.22 37.31 301.39 33.02L344.03 33.02L344.03 48.36L339.74 48.36Q337.79 63.31 328.95 74.62Q336.1 79.3 346.5 81.51L346.5 96.46Q330.12 93.21 318.55 84.63Q306.98 93.21 290.6 96.46L290.6 81.51ZM311.66 48.36Q314 57.72 318.55 64.48Q323.1 57.72 325.44 48.36L311.66 48.36ZM378.59 135.07Q392.37 134.68 401.73 130.39L384.83 121.94L388.99 112.45L378.59 112.45L378.59 98.41L395.1 98.41L398.48 90.74L414.86 90.74L411.48 98.41L445.41 98.41L445.41 112.45L436.57 112.45Q432.54 121.55 427.34 128.05L443.2 136.24L443.2 146.51Q455.29 129.61 462.05 115.7L452.3 87.1L442.55 87.1L443.98 89.83L429.42 89.83Q424.61 79.95 422.53 68.9L418.89 68.9L418.89 88.79L403.81 88.79L403.81 68.9L400.3 68.9Q397.96 80.6 393.41 89.83L378.72 89.83Q384.05 80.21 386.78 68.9L378.59 68.9L378.59 54.08L403.81 54.08L403.81 32.24L418.89 32.24L418.89 54.08L444.11 54.08L444.11 68.9L435.92 68.9Q438 77.48 441.51 84.76Q449.57 59.54 452.3 31.07L468.29 31.07Q467.9 35.88 466.86 43.94L497.8 43.94L497.8 60.84L492.99 60.84Q492.08 73.06 490.13 84.89Q487.4 99.71 483.11 112.19L498.45 148.2L481.68 148.2L473.62 128.96Q470.11 136.11 462.57 148.2L443.2 148.2L443.2 151.32L416.94 138.06Q401.6 149.37 378.59 149.5L378.59 135.07ZM395.88 33.54L400.95 50.96L386.65 50.96L381.71 33.54L395.88 33.54ZM414.34 121.42Q417.72 117.78 420.71 112.45L405.37 112.45L403.81 115.96L414.34 121.42ZM426.69 33.54L440.99 33.54L436.05 50.96L421.88 50.96L426.69 33.54ZM471.02 98.15Q475.96 82.42 477.91 60.84L464.26 60.84L462.57 69.42L471.02 98.15ZM534.31 129.09L543.41 129.09L565.77 89.96L529.5 89.96L529.5 73.32L646.5 73.32L646.5 89.96L585.66 89.96L563.3 129.09L620.37 129.09L612.18 109.85L631.16 109.85L646.5 145.86L534.31 145.86L534.31 129.09ZM538.73 37.05L637.27 37.05L637.27 53.69L538.73 53.69L538.73 37.05Z',
        })),
        createElement('span', { className: 'zhengshuyun-brand-badge' }, t('badge')),
      )
    }

    function BrandText({ t }) {
      return createElement('span', { className: 'zhengshuyun-brand-text', lang: 'zh-CN' }, t('name'))
    }

    function HomeBrand({ t }) {
      return createElement(Fragment, null,
        createElement(BrandText, { t }),
        createElement('span', { className: 'zhengshuyun-home-title', role: 'heading', 'aria-level': 1 }, t('homeTitle')),
      )
    }

    // 实心圆角图标视觉份量比轮廓图形更重，按比例微缩一档使图文与收起态轨道更均衡。
    function SidebarMark({ size }) {
      const markSize = Math.round((size * 11) / 12)
      return createElement('svg', {
        className: 'zhengshuyun-brand-mark',
        width: markSize,
        height: markSize,
        viewBox: '0 0 170 170',
        fill: 'currentColor',
        'aria-hidden': true,
      }, createElement('path', {
        fillRule: 'evenodd',
        d: `M52.2104 170L130.842 170C152.468 170 170 152.468 170 130.842L170 52.2104C170 23.3754 146.625 0 117.79 0L39.1578 0C17.5316 0 0 17.5316 0 39.1578L0 117.79C0 146.625 23.3754 170 52.2104 170Z
          M27.0088 103.586L74.4103 54.8387L99.2936 54.8387L41.1273 117.805C36.2606 123.074 39.9973 131.613 47.1697 131.613L142.353 131.613L142.353 131.669C146.98 132.181 150.578 136.104 150.578 140.867C150.578 145.63 146.98 149.553 142.353 150.064L142.353 150.121L46.6668 150.121C22.4235 150.121 10.1078 120.968 27.0088 103.586Z
          M153.52 117.217L153.547 117.217L153.547 114.476L153.547 114.476L153.547 78.8307L153.433 78.8307L117.902 114.362L117.902 114.476L145.321 114.476L145.321 114.484L153.52 117.217Z
          M145.321 117.169L145.321 117.217L145.466 117.217L145.321 117.169Z
          M142.762 65.7281L95.3608 114.476L70.4775 114.476L128.644 51.5092C133.511 46.2406 129.774 37.7016 122.601 37.7016L27.4185 37.7016L27.4185 37.6452C22.7914 37.1338 19.1926 33.2109 19.1926 28.4476C19.1926 23.6843 22.7914 19.7614 27.4185 19.2501L27.4185 19.1936L123.104 19.1936C147.348 19.1936 159.663 48.3469 142.762 65.7281Z
          M16.4779 51.4119L16.4518 51.4119L16.4518 54.1533L16.4507 54.1533L16.4507 89.7984L16.5648 89.7984L52.0959 54.2673L52.0959 54.1533L24.6776 54.1533L24.6776 54.1448L16.4779 51.4119Z
          M24.6776 51.4604L24.6776 51.4119L24.5317 51.4119L24.6776 51.4604Z`,
      }))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(locale, messages))
        ctx.slots.inject('sidebar.brand.mark', () =>
          ctx.slots.inject('sidebar.brand.name', function* () {
            yield ctx.slots.register({ name: 'sidebar.brand.mark' }, SidebarMark)
            yield ctx.slots.register({ name: 'sidebar.brand.name', locale }, SidebarBrandName)
          }))
        ctx.slots.inject('conversation.hero.brand.mark', () =>
          ctx.slots.register({ name: 'conversation.hero.brand.mark', locale }, HomeBrand))
        if (location.protocol !== 'dsh-app:' || location.hostname !== 'app') return
        ctx.effect(() => ctx.locale.register(accountLocale, accountMessages))
        const account = createSnapshotStore({ status: 'loading' })
        const action = createSnapshotStore({})
        const controller = new AbortController()
        const operations = createAccountOperations(account, action, controller.signal)
        ctx.effect(() => () => { controller.abort() })
        ctx.inject(['remote'], accountCtx => {
          accountCtx.effect(() => accountCtx.remote.$on('credentials/record-updated', key => {
            if (key.startsWith('zhengshuyun-brand/logto-')) void operations.refreshAccount()
          }))
          accountCtx.on('connection/reset', () => { void operations.refreshAccount() })
          void operations.refreshAccount()
        })
        ctx.slots.inject('settings.launcher', () => ctx.slots.register({
          name: 'settings.launcher', priority: -1, locale: accountLocale,
          inject: () => ({ operations, hooks: { account, action } }),
        }, AccountLauncher))
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'account', priority: -1, order: -10,
          label: () => ctx.locale.bind(accountLocale)('nav'), locale: accountLocale,
          inject: () => ({ operations, hooks: { account, action } }),
        }, AccountSection))
      },
    }
  },
})
