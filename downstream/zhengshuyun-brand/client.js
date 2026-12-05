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
    const { Button, IconUserOutlineMedium } = require('@deepseek-ai/dsh-client-ui-primitives')
    const locale = 'zhengshuyunBrand'
    const messages = { name: '整数云' }
    const accountLocale = 'zhengshuyunAccount'
    const accountPath = '/api/zhengshuyun/account'
    const accountMessages = {
      zh: {
        nav: '账号与余额', signIn: '登录整数云', signingIn: '正在登录…', signInFailed: '登录未完成，请重试',
        openLogin: '在浏览器中打开登录页',
        loading: '加载中…', accountUnavailable: '账号加载失败', walletUnavailable: '钱包余额加载失败',
        available: '可用余额',
        usage: '查询用量', topUp: '充值', retry: '重试',
      },
      en: {
        nav: 'Account and balance', signIn: 'Sign in to Integer Cloud', signingIn: 'Signing in…', signInFailed: 'Sign-in did not complete. Try again.',
        openLogin: 'Open sign-in page in browser',
        loading: 'Loading…', accountUnavailable: 'Could not load the account', walletUnavailable: 'Could not load the wallet balance',
        available: 'Available balance',
        usage: 'View usage', topUp: 'Top up', retry: 'Retry',
      },
    }

    async function requestAccount(query, init) {
      const response = await fetch(`${accountPath}${query}`, { ...init, redirect: 'error' })
      if (!response.ok) throw new Error(`整数云账号请求失败（${response.status}）`)
      return response.json()
    }

    function AccountSection({ t }) {
      const [snapshot, setSnapshot] = useState()
      const [failed, setFailed] = useState(false)
      const [revision, setRevision] = useState(0)
      const [login, setLogin] = useState('idle')
      const [authorizeUrl, setAuthorizeUrl] = useState()
      const [failedAvatar, setFailedAvatar] = useState()
      const loginRequest = useRef()
      const retry = () => setRevision(value => value + 1)

      useEffect(() => () => { loginRequest.current?.abort() }, [])

      useEffect(() => {
        const controller = new AbortController()
        const { signal } = controller
        setFailed(false)
        setSnapshot(undefined)
        requestAccount('?wallet', { signal }).then(value => {
          if (!signal.aborted) setSnapshot(value)
        }).catch(() => {
          if (!signal.aborted) setFailed(true)
        })
        return () => { controller.abort() }
      }, [revision])

      async function signIn() {
        const controller = new AbortController()
        const { signal } = controller
        loginRequest.current = controller
        setLogin('busy')
        try {
          const { attempt } = await requestAccount('', { method: 'POST', signal })
          if (signal.aborted) return
          if (attempt?.phase !== 'waiting-browser' && attempt?.phase !== 'exchanging') {
            setLogin('failed')
            return
          }
          if (attempt.phase === 'waiting-browser') {
            setAuthorizeUrl(attempt.authorizeUrl)
            window.open(attempt.authorizeUrl, '_blank', 'noopener,noreferrer')
          }
          const result = await requestAccount(`?wait=${encodeURIComponent(attempt.id)}`, { signal })
          if (signal.aborted) return
          const completed = result.attempt?.phase === 'succeeded'
          setLogin(completed ? 'idle' : 'failed')
          if (completed) retry()
        } catch (_error) {
          if (!signal.aborted) setLogin('failed')
        } finally {
          loginRequest.current = undefined
          if (!signal.aborted) setAuthorizeUrl(undefined)
        }
      }

      const card = (...children) => createElement('div', { className: 'zhengshuyun-account-card' }, ...children)
      const section = (...children) => createElement('section', { className: 'zhengshuyun-account', 'aria-label': t('nav') }, ...children)
      const link = (label, href, className) => createElement('a',
        { href, className, target: '_blank', rel: 'noopener noreferrer' }, t(label))
      const row = (...children) => createElement('div', { className: 'zhengshuyun-account-row' }, ...children)
      const error = (label) => row(createElement('span', { role: 'status' }, t(label)),
        createElement(Button, { variant: 'outline', onClick: retry }, t('retry')))

      if (failed) return section(card(error('accountUnavailable')))
      if (snapshot === undefined) return section(card(createElement('span', { role: 'status' }, t('loading'))))
      if (snapshot.status === 'signed-out') {
        return section(card(row(
          createElement(Button, { variant: 'primary', onClick: signIn, disabled: login === 'busy' }, t(login === 'busy' ? 'signingIn' : 'signIn')),
          authorizeUrl && link('openLogin', authorizeUrl),
          login === 'failed' ? createElement('span', { role: 'status' }, t('signInFailed')) : null,
        )))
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
      ))
      const actions = createElement('div', { className: 'zhengshuyun-account-footer' },
        link('usage', 'https://zhengshuyun.com/console/ai', 'zhengshuyun-account-action'),
        link('topUp', 'https://zhengshuyun.com/console/wallet', 'zhengshuyun-account-action zhengshuyun-account-action-primary'),
      )
      if (wallet === null) return section(identity, card(error('walletUnavailable'), actions))

      const currency = new Intl.NumberFormat(document.documentElement.lang || 'zh-CN', { style: 'currency', currency: wallet.currency })
      return section(
        identity,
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
        ctx.effect(() => {
          const controller = new AbortController()
          const { signal } = controller
          void fetch(accountPath, { redirect: 'error', signal }).then(async response => {
            await response.body?.cancel()
            if (signal.aborted || response.status === 404) return
            if (!response.ok) throw new Error(`整数云账号请求失败（${response.status}）`)
            ctx.slots.inject('settings.section', () => ctx.slots.register({
              name: 'settings.section', id: 'account', priority: -1, order: -10,
              label: () => ctx.locale.bind(accountLocale)('nav'), locale: accountLocale,
            }, AccountSection))
          }).catch(error => {
            if (!signal.aborted) console.warn('整数云账号设置加载失败', error)
          })
          return () => { controller.abort() }
        })
      },
    }
  },
})
