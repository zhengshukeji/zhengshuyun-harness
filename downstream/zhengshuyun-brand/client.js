/** 在工作区保留原有布局，只替换品牌所在的插槽。 */
window.__ModuleLoader__.load({
  id: '@zhengshuyun/dsh-brand',
  meta() {
    return {
      stylesheets: {
        'brand.css': {
          text: () => `
            .zhengshuyun-brand-text { white-space: nowrap; font-weight: 500; }
            .zhengshuyun-brand-mark { display: block; }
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
              height: 32px;
              padding: 6px calc(var(--dsh-sidebar-row-padding) - var(--dsh-sidebar-paint-inset));
              border: 0;
              border-inline: var(--dsh-sidebar-paint-inset) solid transparent;
              border-radius: var(--dsw-radius-md);
              background: transparent;
              background-clip: padding-box;
              color: var(--dsw-alias-label-primary);
              font: inherit;
              font-size: 14px;
              line-height: 20px;
              cursor: pointer;
            }
            .zhengshuyun-account-trigger[data-signed-in='true'] {
              height: 44px;
              padding: 6px;
              border-inline: 0;
              background-clip: border-box;
            }
            .zhengshuyun-account-trigger[data-collapsed='true'] {
              justify-content: center;
              gap: 0;
              width: 36px;
              height: 36px;
              padding: 0;
              border-inline: 0;
              background-clip: border-box;
            }
            @media (hover: hover) {
              .zhengshuyun-account-trigger:hover { background-color: var(--dsw-alias-interactive-bg-hover); }
            }
            .zhengshuyun-account-trigger > svg { flex: none; }
            .zhengshuyun-account-trigger-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
            .zhengshuyun-account-trigger-avatar {
              display: grid;
              place-items: center;
              flex: none;
              width: 24px;
              height: 24px;
              border-radius: 50%;
              corner-shape: round;
              color: var(--dsw-alias-label-tertiary);
              background: var(--dsw-alias-bg-skeleton);
            }
            .zhengshuyun-account-signed-out-menu[role='menu'] {
              min-width: min(124px, calc(100vw - 24px));
              max-width: min(280px, calc(100vw - 24px));
            }
            .zhengshuyun-account-signed-out-menu [role='menuitem'] {
              min-height: 40px;
              gap: 8px;
              padding: 8px 10px;
              border-radius: var(--dsw-radius-md);
              font-size: 14px;
              line-height: 22px;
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
            .zhengshuyun-account-avatar img { width: 100%; height: 100%; object-fit: cover; }
            .zhengshuyun-account-name { font-size: 14px; font-weight: 500; overflow-wrap: anywhere; }
            .zhengshuyun-account-contact { color: var(--dsw-alias-label-tertiary); }
            .zhengshuyun-model-setup {
              display: flex;
              flex-wrap: wrap;
              align-items: center;
              justify-content: center;
              gap: 6px;
              padding-block: 4px;
            }
            .zhengshuyun-account-balance { min-height: 40px; }
            .zhengshuyun-account-available {
              margin-inline-start: auto;
              font-size: 18px;
              line-height: 28px;
              font-weight: 500;
              font-variant-numeric: tabular-nums;
            }
            .zhengshuyun-account-footer {
              display: flex;
              justify-content: flex-end;
              flex-wrap: wrap;
              gap: 10px;
              border-top: 0.5px solid var(--dsw-alias-border-l2);
              padding-top: 12px;
              margin-top: 4px;
            }
            .zhengshuyun-account-action {
              display: inline-flex;
              align-items: center;
              justify-content: center;
              box-sizing: border-box;
              min-height: 36px;
              min-width: 58px;
              padding: 0 14px;
              border: 0.5px solid var(--dsw-alias-border-l3);
              border-radius: var(--dsw-radius-md);
              color: var(--dsw-alias-label-primary);
              font-size: 14px;
              text-decoration: none;
              white-space: nowrap;
            }
            .zhengshuyun-account-action-primary {
              border-color: transparent;
              background: var(--dsw-alias-button-primary-fill);
              color: var(--dsw-alias-label-primary-foreground);
              font-weight: 500;
            }
            @media (hover: hover) {
              .zhengshuyun-account-action:hover { background: var(--dsw-alias-interactive-bg-hover); }
              .zhengshuyun-account-action-primary:hover { background: var(--dsw-alias-button-primary-hover); }
            }
            .zhengshuyun-account-card a:focus-visible {
              outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
              outline-offset: 2px;
            }
          `,
        },
      },
    }
  },
  factory(require) {
    const { createElement, useEffect, useRef, useState } = require('react')
    const { createSnapshotStore } = require('@deepseek-ai/dsh-client-store')
    const { Button, Menu, Tooltip, IconEllipsisOutlineMedium, IconSettingsOutlineRegular, IconUserOutlineRegular, IconUserOutlineMedium } = require('@deepseek-ai/dsh-client-ui-primitives')
    const locale = 'zhengshuyunBrand'
    const messages = { name: '整数云' }
    const accountLocale = 'zhengshuyunAccount'
    const accountPath = '/api/zhengshuyun/account'
    const accountMessages = {
      zh: {
        menu: '账号菜单', more: '更多', settings: '设置', signedIn: '已登录',
        nav: '账号与余额', signIn: '登录整数云', signingIn: '正在登录…', signInFailed: '登录未完成，请重试',
        openLogin: '在浏览器中打开登录页',
        loading: '加载中…', accountUnavailable: '账号加载失败', walletUnavailable: '钱包余额加载失败',
        available: '可用余额',
        usage: '查询用量', topUp: '充值', retry: '重试',
        signOut: '退出登录', switchAccount: '切换账号', cancelLogin: '取消登录',
        signOutFailed: '退出失败，请重试', cancelFailed: '取消登录失败，请重试',
        configureKey: '填写 API Key', retryModels: '重试连接', manageKey: '管理 API 密钥',
        modelIdle: '模型尚未连接', modelConnecting: '正在连接整数云模型…', modelReady: '整数云模型已连接',
        modelRetry: '整数云模型连接失败', modelKey: '专用 Key 不可用，请检查密钥状态',
        modelBalance: '钱包可用余额不足', modelQuota: 'Key 剩余额度不足', modelNoModels: '当前账号暂无可用模型',
      },
      en: {
        menu: 'Account menu', more: 'More', settings: 'Settings', signedIn: 'Signed in',
        nav: 'Account and balance', signIn: 'Sign in to Integer Cloud', signingIn: 'Signing in…', signInFailed: 'Sign-in did not complete. Try again.',
        openLogin: 'Open sign-in page in browser',
        loading: 'Loading…', accountUnavailable: 'Could not load the account', walletUnavailable: 'Could not load the wallet balance',
        available: 'Available balance',
        usage: 'View usage', topUp: 'Top up', retry: 'Retry',
        signOut: 'Sign out', switchAccount: 'Switch account', cancelLogin: 'Cancel sign-in',
        signOutFailed: 'Could not sign out. Try again.', cancelFailed: 'Could not cancel sign-in. Try again.',
        configureKey: 'Enter API key', retryModels: 'Retry connection', manageKey: 'Manage API keys',
        modelIdle: 'Models are disconnected', modelConnecting: 'Connecting to Integer Cloud models…', modelReady: 'Integer Cloud models connected',
        modelRetry: 'Could not connect to Integer Cloud models', modelKey: 'Check the status of the desktop API key',
        modelBalance: 'Insufficient wallet balance', modelQuota: 'Insufficient API key quota', modelNoModels: 'No models available for this account',
      },
    }
    const modelLabels = {
      idle: 'modelIdle', connecting: 'modelConnecting', ready: 'modelReady', retry: 'modelRetry',
      key: 'modelKey', balance: 'modelBalance', quota: 'modelQuota', 'no-models': 'modelNoModels',
    }

    async function requestAccount(query, init) {
      const response = await fetch(`${accountPath}${query}`, { ...init, redirect: 'error' })
      if (!response.ok) throw new Error(`整数云账号请求失败（${response.status}）`)
      return response.json()
    }

    function AccountLauncher({ wide, settingsShortcut, openSettings, bindSettings, refreshSignedIn, useSignedIn, t }) {
      const signedIn = useSignedIn(value => value)
      const [open, setOpen] = useState(false)
      const trigger = useRef(null)
      useEffect(() => bindSettings(openSettings), [bindSettings, openSettings])
      const anchor = createElement('button', {
        ref: trigger, type: 'button', className: 'zhengshuyun-account-trigger',
        'data-collapsed': !wide, 'data-signed-in': signedIn,
        'aria-label': t('menu'), 'aria-haspopup': 'menu', 'aria-expanded': open,
        onClick: () => {
          if (!open) void refreshSignedIn()
          setOpen(value => !value)
        },
      }, signedIn
        ? createElement('span', { className: 'zhengshuyun-account-trigger-avatar' }, createElement(IconUserOutlineRegular, { size: 14 }))
        : createElement(IconEllipsisOutlineMedium, { size: 14 }),
      wide && createElement('span', { className: 'zhengshuyun-account-trigger-label' }, t(signedIn ? 'signedIn' : 'more')))
      return createElement('div', { className: 'zhengshuyun-account-launcher', 'data-inset': signedIn && wide }, createElement(Menu, {
        open, side: 'top', portal: true, autoFocus: true, className: 'zhengshuyun-account-menu-anchor',
        listClassName: signedIn ? undefined : 'zhengshuyun-account-signed-out-menu',
        anchor: createElement(Tooltip, { label: t('menu'), disabled: wide || open }, anchor),
        items: [
          { id: 'settings', label: t('settings'), icon: createElement(IconSettingsOutlineRegular, { size: 14 }),
            ...(settingsShortcut === undefined ? {} : { shortcut: settingsShortcut }) },
          { id: 'account', label: t(signedIn ? 'nav' : 'signIn'), icon: createElement(IconUserOutlineRegular, { size: 14 }) },
        ],
        onClose: () => setOpen(false),
        onSelect: id => {
          setOpen(false)
          trigger.current?.focus()
          openSettings(id === 'account' ? 'account' : undefined)
        },
      }))
    }

    function ModelSetup({ t, openSettings, useDirectory, useSignedIn }) {
      const empty = useDirectory(value => value.status === 'ready' && !value.groups.some(group => group.models.length > 0))
      const signedIn = useSignedIn(value => value)
      if (!empty) return null
      return createElement('div', { className: 'zhengshuyun-model-setup' },
        createElement(Button, { variant: 'primary', size: 'sm', onClick: () => openSettings('account') }, t(signedIn ? 'nav' : 'signIn')),
        createElement(Button, { variant: 'outline', size: 'sm', onClick: () => openSettings('models') }, t('configureKey')),
      )
    }

    function AccountSection({ t, setSignedIn, useSignedIn }) {
      const signedIn = useSignedIn(value => value)
      const [snapshot, setSnapshot] = useState()
      const [failed, setFailed] = useState(false)
      const [revision, setRevision] = useState(0)
      const [action, setAction] = useState()
      const [actionError, setActionError] = useState()
      const [attempt, setAttempt] = useState()
      const [failedAvatar, setFailedAvatar] = useState()
      const actionRequest = useRef()
      const profileRequest = useRef()
      const retry = () => setRevision(value => value + 1)

      useEffect(() => () => { actionRequest.current?.abort() }, [])

      useEffect(() => {
        const controller = new AbortController()
        profileRequest.current = controller
        const { signal } = controller
        setFailed(false)
        requestAccount('?wallet', { signal }).then(value => {
          if (signal.aborted) return
          setSignedIn(value.status === 'signed-in')
          setSnapshot(value)
          if (value.modelStatus === 'connecting') {
            requestAccount('?models', { signal }).then(result => {
              if (signal.aborted) return
              if (result.status === 'signed-out') showSignedOut()
              else setSnapshot({ ...value, modelStatus: result.modelStatus })
            }).catch(() => {
              if (!signal.aborted) setSnapshot({ ...value, modelStatus: 'retry' })
            })
          }
        }).catch(() => {
          if (!signal.aborted) setFailed(true)
        })
        return () => { controller.abort() }
      }, [revision, setSignedIn])

      async function perform(kind, failure, run) {
        if (actionRequest.current !== undefined) return
        const controller = new AbortController()
        const { signal } = controller
        profileRequest.current?.abort()
        actionRequest.current = controller
        setAction(kind)
        setActionError(undefined)
        try {
          await run(signal)
        } catch (_error) {
          if (!signal.aborted) setActionError(failure)
        } finally {
          actionRequest.current = undefined
          if (!signal.aborted) {
            setAttempt(undefined)
            setAction(undefined)
          }
        }
      }

      function showSignedOut() {
        setFailed(false)
        setSnapshot({ status: 'signed-out' })
        setSignedIn(false)
      }

      function signIn(reauthenticate) {
        return perform('login', 'signInFailed', async signal => {
          const start = await requestAccount(reauthenticate ? '?switch' : '', { method: 'POST', signal })
          if (signal.aborted) return
          if (start.status === 'signed-out') showSignedOut()
          if (start.attempt?.phase === 'waiting-browser' || start.attempt?.phase === 'exchanging') {
            setAttempt(start.attempt)
            if (start.attempt.phase === 'waiting-browser') window.open(start.attempt.authorizeUrl, '_blank', 'noopener,noreferrer')
            const result = await requestAccount(`?wait=${encodeURIComponent(start.attempt.id)}`, { signal })
            if (signal.aborted) return
            if (result.attempt?.phase === 'cancelled') return
            if (result.attempt?.phase !== 'succeeded' || result.status !== 'credential-stored') {
              setActionError('signInFailed')
              return
            }
          } else if (start.status !== 'credential-stored') {
            setActionError('signInFailed')
            return
          }
          setSignedIn(true)
          setSnapshot(undefined)
          retry()
        })
      }

      function signOut() {
        return perform('logout', 'signOutFailed', async signal => {
          await requestAccount('?logout', { method: 'POST', signal })
          if (!signal.aborted) showSignedOut()
        })
      }

      function retryModels() {
        return perform('retry', 'modelRetry', async signal => {
          const result = await requestAccount('?retry', { method: 'POST', signal })
          if (signal.aborted) return
          if (result.status === 'signed-out') showSignedOut()
          else setSnapshot(value => ({ ...value, modelStatus: result.modelStatus }))
        })
      }

      async function cancelLogin() {
        const signal = actionRequest.current?.signal
        if (signal === undefined || attempt === undefined) return
        try {
          await requestAccount(`?cancel=${encodeURIComponent(attempt.id)}`, { method: 'POST', signal })
        } catch (_error) {
          if (!signal.aborted) setActionError('cancelFailed')
        }
      }

      const card = (...children) => createElement('div', { className: 'zhengshuyun-account-card' }, ...children)
      const section = (...children) => createElement('section', { className: 'zhengshuyun-account', 'aria-label': t('nav') }, ...children)
      const link = (label, href, className) => createElement('a',
        { href, className, target: '_blank', rel: 'noopener noreferrer' }, t(label))
      const row = (...children) => createElement('div', { className: 'zhengshuyun-account-row' }, ...children)
      const error = (label) => row(createElement('span', { role: 'status' }, t(label)),
        createElement(Button, { variant: 'outline', onClick: retry }, t('retry')))
      const actionNotice = actionError === undefined ? null : createElement('span', { role: 'status' }, t(actionError))
      const accountActions = () => row(
        createElement(Button, { variant: 'outline', size: 'sm', onClick: () => signIn(true), disabled: action !== undefined }, t('switchAccount')),
        createElement(Button, { variant: 'outline', size: 'sm', onClick: signOut, disabled: action !== undefined }, t('signOut')),
      )

      if (failed) return section(card(error('accountUnavailable'), signedIn && accountActions(), actionNotice))
      if (snapshot === undefined) return section(card(createElement('span', { role: 'status' }, t('loading'))))
      if (snapshot.status === 'signed-out') {
        return section(card(row(
          createElement(Button, { variant: 'primary', onClick: () => signIn(false), disabled: action !== undefined }, t(action === 'login' ? 'signingIn' : 'signIn')),
          attempt?.authorizeUrl && link('openLogin', attempt.authorizeUrl),
          attempt && createElement(Button, { variant: 'outline', onClick: cancelLogin }, t('cancelLogin')),
        ), actionNotice))
      }

      const { account, wallet } = snapshot
      const avatar = createElement('span', { className: 'zhengshuyun-account-avatar', 'aria-hidden': true },
        account.avatarUrl && account.avatarUrl !== failedAvatar
          ? createElement('img', {
            src: account.avatarUrl, alt: '', referrerPolicy: 'no-referrer',
            onError: () => setFailedAvatar(account.avatarUrl),
          })
          : createElement(IconUserOutlineMedium, { size: 16 }),
      )
      const identity = card(createElement('div', { className: 'zhengshuyun-account-identity' }, avatar,
        createElement('div', null,
          createElement('div', { className: 'zhengshuyun-account-name' }, account.name),
          account.contact ? createElement('div', { className: 'zhengshuyun-account-contact' }, account.contact) : null,
        ),
      ), accountActions(), actionNotice)
      const { links } = snapshot
      const modelStatus = action === 'retry' ? 'connecting' : snapshot.modelStatus
      const canRetryModels = modelStatus === 'retry' || modelStatus === 'idle' || modelStatus === 'no-models' || modelStatus === 'key'
      const connection = card(row(
        createElement('span', { role: 'status' }, t(modelLabels[modelStatus])),
        (modelStatus === 'key' || modelStatus === 'quota') && link('manageKey', links.keyUrl, 'zhengshuyun-account-action'),
        modelStatus === 'balance' && link('topUp', links.topUpUrl, 'zhengshuyun-account-action zhengshuyun-account-action-primary'),
        canRetryModels && createElement(Button,
          { variant: 'outline', size: 'sm', onClick: retryModels, disabled: action !== undefined }, t('retryModels')),
      ))
      const actions = createElement('div', { className: 'zhengshuyun-account-footer' },
        link('usage', links.usageUrl, 'zhengshuyun-account-action'),
        modelStatus !== 'balance' && link('topUp', links.topUpUrl, 'zhengshuyun-account-action zhengshuyun-account-action-primary'),
      )
      if (wallet === null) return section(identity, connection, card(error('walletUnavailable'), actions))

      const currency = new Intl.NumberFormat(document.documentElement.lang || 'zh-CN', { style: 'currency', currency: wallet.currency })
      return section(
        identity,
        connection,
        card(
          createElement('div', { className: 'zhengshuyun-account-row zhengshuyun-account-balance' },
            createElement('span', null, t('available')),
            createElement('span', { className: 'zhengshuyun-account-available' }, currency.format(wallet.availableAmount)),
          ),
          actions,
        ),
      )
    }

    function BrandText({ t }) {
      return createElement('span', { className: 'zhengshuyun-brand-text', lang: 'zh-CN' }, t('name'))
    }

    // 使用整数云素材库的标志，沿用侧栏提供的尺寸和文字颜色。
    function SidebarMark({ size }) {
      return createElement('svg', {
        className: 'zhengshuyun-brand-mark',
        width: size,
        height: size,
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
        ctx.effect(() => ctx.locale.register(locale, { zh: messages, en: messages }))
        ctx.slots.inject('sidebar.brand.mark', () =>
          ctx.slots.inject('sidebar.brand.name', function* () {
            yield ctx.slots.register({ name: 'sidebar.brand.mark' }, SidebarMark)
            yield ctx.slots.register({ name: 'sidebar.brand.name', locale }, BrandText)
          }))
        ctx.slots.inject('conversation.hero.brand.mark', () =>
          ctx.slots.register({ name: 'conversation.hero.brand.mark', locale }, BrandText))
        if (location.protocol !== 'dsh-app:' || location.hostname !== 'app') return
        ctx.effect(() => ctx.locale.register(accountLocale, accountMessages))
        const signedIn = createSnapshotStore(false)
        const controller = new AbortController()
        const { signal } = controller
        let revision = 0
        let openSettings
        function bindSettings(open) {
          openSettings = open
          return () => { if (openSettings === open) openSettings = undefined }
        }
        function setSignedIn(value) {
          revision += 1
          signedIn.set(value)
        }
        async function refreshSignedIn() {
          const current = ++revision
          try {
            const state = await requestAccount('', { signal })
            if (!signal.aborted && current === revision) setSignedIn(state.status === 'credential-stored')
          } catch (error) {
            if (!signal.aborted) console.warn('整数云登录状态加载失败', error)
          }
        }
        ctx.effect(() => {
          void refreshSignedIn()
          return () => { controller.abort() }
        })
        ctx.slots.inject('settings.launcher', () => ctx.slots.register({
          name: 'settings.launcher', priority: -1, locale: accountLocale,
          inject: () => ({ bindSettings, refreshSignedIn, hooks: { signedIn } }),
        }, AccountLauncher))
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'account', priority: -1, order: -10,
          label: () => ctx.locale.bind(accountLocale)('nav'), locale: accountLocale,
          inject: () => ({ setSignedIn, hooks: { signedIn } }),
        }, AccountSection))
        ctx.inject(['modelDirectories'], scope => {
          scope.slots.inject('conversation.input.dock', () => scope.slots.register({
            name: 'conversation.input.dock', id: 'zhengshuyun-model-setup', locale: accountLocale,
            inject: sessionId => ({ openSettings: section => openSettings?.(section),
              hooks: { signedIn, directory: scope.modelDirectories.directoryFor(sessionId).store } }),
          }, ModelSetup))
        })
      },
    }
  },
})
