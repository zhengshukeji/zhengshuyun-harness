// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { type Plugin, Service } from '@deepseek-ai/cordis'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import * as store from '@deepseek-ai/dsh-client-store'
import { SlotTestRuntime, usePinnedBrowserLanguages } from '@deepseek-ai/dsh-client-test-runtime'
import * as primitives from '@deepseek-ai/dsh-client-ui-primitives/client'
import { resolveSlotLabel } from '@deepseek-ai/dsh-client-ui-slots/client'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import * as react from 'react'
import { expect, it, onTestFinished, vi } from 'vitest'
import { buildDesktopBrandClient } from '../../../zhengshuyun/dsh-brand/desktop-build.mjs'
import { marketIndex } from '../../../zhengshuyun/dsh-brand/identity.mjs'

const bundle = readFileSync(buildDesktopBrandClient(), 'utf8')
const modules = { react, '@deepseek-ai/dsh-client-store': store, '@deepseek-ai/dsh-client-ui-primitives': primitives }

usePinnedBrowserLanguages('zh-CN')

function desktopBrand(
  fetch: (path: string) => Response | Promise<Response>,
  updates?: object,
  desktop?: { version: string; updates: boolean },
): Plugin {
  const load = vi.fn<(bundle: { factory(require: (name: keyof typeof modules) => object): Plugin }) => void>()
  runInNewContext(bundle, {
    window: {
      open: window.open, __ModuleLoader__: { load }, dshDesktop: { protocolVersion: 1, updates }, __ZHENGSHUYUN_DESKTOP__: desktop,
    },
    location: new URL('dsh-app://app/'), document, fetch, AbortController, console,
  })
  return load.mock.calls[0]![0].factory(name => modules[name])
}

async function accountRuntime() {
  const client = await SlotTestRuntime.create()
  onTestFinished(() => client.dispose())
  const locale = new LocaleRuntime(client.ctx)
  client.ctx.provide('locale', locale)
  client.slots.installLocale(locale)
  return client
}

it('offers Integer Cloud Git updates without Discover and keeps a pending refresh when switching details with Discover enabled', async () => {
  const client = await accountRuntime()
  const { panelInfo } = client
  client.ctx.provide('layout', {
    panelInfo, selectPanel: vi.fn(), beginNavigation: vi.fn(), toggleSidebar: vi.fn(), openRightbar: vi.fn(), closeRightbar: vi.fn(),
  })
  await client.declare({
    main: { kind: 'keyed', scope: 'root' },
    'plugins.tab': { kind: 'list', scope: 'root' },
    'plugins.detail.actions': { kind: 'list', scope: 'root' },
  })
  const pkg = {
    name: '@zhengshuyun/dsh-video', version: '1.0.3', update: 'git', source: 'git+https://example.org/video.git#v1.0.3',
    availability: 'profile' as const, installed: true, official: false, enabled: true, rows: [],
  }
  const target = { packageName: pkg.name, from: pkg.version, source: pkg.source, version: '1.0.4', spec: 'git+https://example.org/video.git#v1.0.4' }
  const manager = store.createSnapshotStore({
    status: 'ready', refreshStatus: 'idle', packages: [pkg], update: null, install: { open: false }, busy: [],
  })
  const openGitUpdate = vi.fn()
  const navigation = store.defineStore({
    init: () => ({ tab: 'installed', detail: '' }),
    actions: { select: (draft, name: string) => { draft.detail = name } },
  })
  const page = navigation.create()
  await client.mount({
    inject: ['slots'],
    apply(ctx) {
      ctx.effect(() => ctx.slots.register({
        name: 'main', key: 'plugins',
        store: { ...navigation, create: () => page },
        inject: () => ({ hooks: { pluginManager: manager }, openGitUpdate }),
      }, () => null))
      ctx.provide('pluginNavigation', { openList: vi.fn(), openItem: vi.fn(), openBundle: vi.fn(), openSection: vi.fn() })
    },
  })
  const path = '/api/zhengshuyun/plugin-updates'
  const requests: string[] = []
  await client.mount(desktopBrand((url) => {
    if (!url.startsWith(path)) return Response.json({ status: 'signed-out' })
    requests.push(url)
    return Response.json([target])
  }))
  expect(requests).toEqual([])
  type PanelId = ReturnType<typeof panelInfo.getSnapshot>['activePanelId']
  panelInfo.set({ activePanelId: 'plugins' as PanelId })
  const { view } = client.renderSlot('plugins.detail.actions', { subject: { kind: 'bundle', pkg } })
  fireEvent.click(await view.findByRole('button', { name: '更新到 v1.0.4' }))
  expect(openGitUpdate).toHaveBeenCalledExactlyOnceWith(target)
  manager.set({ ...manager.getSnapshot(), packages: [pkg], refreshStatus: 'refreshing' })
  await waitFor(() => { expect(requests).toEqual([path, path + '?refresh']) })
  manager.set({ ...manager.getSnapshot(), packages: [{ ...pkg, name: '@other/video' }], refreshStatus: 'idle' })
  await waitFor(() => { expect(view.queryByRole('button')).toBeNull() })
  expect(requests).toHaveLength(2)

  const version = { version: target.version, install: { spec: target.spec }, update: true, compatibility: { compatible: true } }
  const exempted = { ...version, version: '2.0.0', compatibility: { compatible: false, exempted: true } }
  const entry = {
    name: pkg.name, installation: { installedVersion: pkg.version },
    versions: [exempted, version], defaultVersion: target.version,
  }
  const refreshed = { ok: true, value: { entries: [entry], nextOffset: null } }
  const pending = Promise.withResolvers<typeof refreshed>()
  // 使用与实际远程命名空间一样的 Cordis 服务，每次读取都会得到新的代理。
  class Market extends Service {
    listIndexes = () => ({ ok: true, value: [{ url: marketIndex }] })
    search = vi.fn((_url: string, query: { refresh: boolean }) =>
      query.refresh ? pending.promise : { ok: true, value: { entries: [], nextOffset: null } })
  }
  const { search } = new Market(client.ctx, 'remote:pluginMarket')
  await client.mount({
    inject: ['slots'],
    apply(ctx) {
      ctx.effect(() => ctx.slots.register({ name: 'plugins.tab', id: 'discover', label: () => '发现' }, () => null))
    },
  })
  manager.set({ ...manager.getSnapshot(), packages: [pkg], refreshStatus: 'idle' })
  await waitFor(() => { expect(search).toHaveBeenCalledWith(marketIndex, expect.objectContaining({ refresh: false })) })
  expect(requests).toHaveLength(2)
  search.mockClear()
  page.actions.select(pkg.name)
  await client.flush()
  expect(search).not.toHaveBeenCalled()
  manager.set({ ...manager.getSnapshot(), refreshStatus: 'refreshing' })
  manager.set({ ...manager.getSnapshot(), packages: [pkg] })
  await waitFor(() => { expect(search).toHaveBeenCalledWith(marketIndex, expect.objectContaining({ refresh: true })) })
  manager.set({ ...manager.getSnapshot(), refreshStatus: 'idle' })
  page.actions.select('@other/video')
  await client.flush()
  pending.resolve(refreshed)
  expect(search).toHaveBeenCalledTimes(1)
  expect(await view.findByRole('button', { name: '更新到 v1.0.4' })).toBeTruthy()
})

it('shows the welcome sign-in avatar and nickname without opening the account menu, even if startup finishes last', async () => {
  const client = await accountRuntime()
  await client.declare({ 'settings.launcher': { kind: 'single', scope: 'root' } })
  const path = '/api/zhengshuyun/account'
  const account = { name: '整数云用户', avatarUrl: 'https://zhengshuyun.com/avatar.png' }
  const attempt = { id: 'welcome' }
  const startup = Promise.withResolvers<Response>()
  const startupRequested = Promise.withResolvers<undefined>()
  const finishStartup = () => { startup.resolve(Response.json({ status: 'signed-out', attempt: null })) }
  onTestFinished(finishStartup)
  let committed = false
  const brand = desktopBrand((url) => {
    if (url === path) {
      if (committed) return Response.json({ status: 'credential-stored', attempt: { ...attempt, phase: 'committing' } })
      startupRequested.resolve(undefined)
      return startup.promise
    }
    if (url === path + '?wait=welcome') {
      return Response.json({ status: 'credential-stored', account, attempt: { ...attempt, phase: 'succeeded' } })
    }
    throw new Error(`Unexpected account request: ${url}`)
  })
  await client.mount(brand)
  const { view } = client.renderSlot('settings.launcher', { wide: true, settingsOpen: false, openSettings: vi.fn(), openOnboarding: vi.fn() })
  await startupRequested.promise
  committed = true
  client.remote.emit('credentials/record-updated', ['zhengshuyun-brand/logto-test'])

  const trigger = await view.findByRole('button', { name: account.name })
  expect(trigger.querySelector('img')?.getAttribute('src')).toBe(account.avatarUrl)
  finishStartup()
  await client.flush()
  expect(view.getByRole('button', { name: account.name }).getAttribute('aria-expanded')).toBe('false')
})

it('warns before interrupting account work and offers sign-in when the session expires', async () => {
  const client = await accountRuntime()
  const hasRunningAccountTasks = vi.fn(async () => ({ ok: true, value: true }))
  client.remote.provideNamespaces({ account: { hasRunningAccountTasks } })
  await client.declare({ 'settings.launcher': { kind: 'single', scope: 'root' } })
  let expired = false
  await client.mount(desktopBrand(() => Response.json(expired
    ? { status: 'signed-out', modelStatus: 'expired' }
    : { status: 'credential-stored', account: { name: '测试账号' } })))
  const { view } = client.renderSlot('settings.launcher', { wide: true, settingsOpen: false, openSettings: vi.fn(), openOnboarding: vi.fn() })
  fireEvent.click(await view.findByRole('button', { name: '测试账号' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: '退出登录' }))
  expect((await screen.findByRole('dialog')).textContent).toContain('退出会中断正在使用此账号的任务')
  expect(hasRunningAccountTasks).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: '取消' }))
  hasRunningAccountTasks.mockRejectedValueOnce(new Error('offline'))
  fireEvent.click(await view.findByRole('button', { name: '测试账号' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: '退出登录' }))
  expect((await screen.findByRole('dialog')).textContent).toContain('暂时无法确认任务状态')
  fireEvent.click(screen.getByRole('button', { name: '取消' }))
  expired = true
  await react.act(async () => { client.remote.emit('credentials/record-updated', ['zhengshuyun-brand/logto-test']) })
  expect(await screen.findByText('整数云登录已失效，请重新登录')).toBeTruthy()
  expect(screen.getByRole('button', { name: '重新登录' })).toBeTruthy()
})

it.each(['balance', 'quota'])('routes the live account quota notice to the %s action', async (modelStatus) => {
  const client = await accountRuntime()
  const open = vi.spyOn(window, 'open').mockReturnValue(null)
  onTestFinished(() => { open.mockRestore() })
  const navigate = vi.fn()
  client.ctx.provide('settingsNavigation', { open: navigate })
  const dismiss = vi.fn()
  await client.root.declare({ 'shell.quota-notice': { kind: 'chain', scope: 'root' } }, ({ renderSlotChain }) =>
    renderSlotChain('shell.quota-notice', { code: 'ACCOUNT_QUOTA', message: '余额不足', dismiss, keepOpen: () => () => {} }))
  const topUpUrl = 'https://example.com/wallet'
  await client.mount(desktopBrand(() => Response.json({
    status: 'credential-stored', account: { name: '测试账号' }, modelStatus, links: { topUpUrl },
  })))
  client.renderRoot()
  fireEvent.click(await screen.findByRole('button', { name: modelStatus === 'balance' ? '充值' : '切换密钥' }))
  expect(dismiss).toHaveBeenCalledOnce()
  if (modelStatus === 'balance') {
    expect(open).toHaveBeenCalledExactlyOnceWith(topUpUrl, '_blank', 'noopener,noreferrer')
    expect(navigate).not.toHaveBeenCalled()
  } else {
    expect(navigate).toHaveBeenCalledExactlyOnceWith({ section: 'account' })
    expect(open).not.toHaveBeenCalled()
  }
})

it('keeps the wallet visible when model access needs a retry and asks before changing the default model', async () => {
  const client = await accountRuntime()
  await client.declare({ 'settings.section': { kind: 'list', scope: 'root' } })
  const path = '/api/zhengshuyun/account'
  const account = { status: 'credential-stored', account: { name: '整数云用户' } }
  let modelStatus = 'no-models'
  let reads = 0
  await client.mount(desktopBrand((url) => {
    if (url === path + '?wallet') {
      reads++
      return Response.json({ ...account, modelStatus: 'connecting', wallet: { currency: 'CNY', availableAmount: '12.34' } })
    }
    if (url === path + '?retry') modelStatus = 'select-model'
    return Response.json({ ...account, keyOptionsStatus: 'ready', keys: [], modelStatus })
  }))
  const { view } = client.renderSlot('settings.section', { close: vi.fn() }, { only: 'account' })
  const retry = await view.findByRole('button', { name: '重试连接' })
  expect(view.getByRole('status').textContent).toMatchInlineSnapshot('"当前密钥没有可用的工具调用模型，请检查授权或切换密钥"')
  fireEvent.click(retry)
  expect(await view.findByText('原默认模型已不可用，请在新对话中选择模型')).toBeTruthy()
  expect(view.getByRole('region', { name: '账号' }).textContent).toContain('12.34')
  expect(reads).toBe(1)
})

it('refreshes the key menu on reopening and displays key names without masked values', async () => {
  const client = await accountRuntime()
  await client.declare({ 'settings.section': { kind: 'list', scope: 'root' } })
  const path = '/api/zhengshuyun/account'
  const account = { status: 'credential-stored', account: { name: '整数云用户' }, modelStatus: 'ready' }
  const currentKey = { source: 'owned', id: 11, name: '当前密钥', masked: 'sk-xxxxxx', status: 'ready' }
  const keyList = { ...account, activeKey: { source: 'owned', id: 11 }, keyOptionsStatus: 'ready', keys: [currentKey] }
  const refreshed = Promise.withResolvers<Response>()
  const refreshRequested = Promise.withResolvers<undefined>()
  const finishRefresh = () => {
    const newKey = { ...currentKey, id: 12, name: '新建密钥' }
    refreshed.resolve(Response.json({ ...keyList, keys: [newKey, currentKey] }))
  }
  onTestFinished(finishRefresh)
  let addedKey = false
  await client.mount(desktopBrand((url) => {
    if (url === path) return Response.json(account)
    if (url === path + '?wallet') return Response.json({ ...account, wallet: null, links: {} })
    if (url === path + '?keys') {
      if (!addedKey) return Response.json(keyList)
      refreshRequested.resolve(undefined)
      return refreshed.promise
    }
    throw new Error(`Unexpected account request: ${url}`)
  }))
  const { view } = client.renderSlot('settings.section', { close: vi.fn() }, { only: 'account' })
  expect(await view.findByText(currentKey.name)).toBeTruthy()
  const trigger = view.getByRole('button', { name: '切换密钥' })
  expect(view.queryByText(/sk-xxxxxx/)).toBeNull()

  fireEvent.click(trigger)
  const currentOption = await screen.findByRole('menuitem', { name: currentKey.name })
  fireEvent.keyDown(currentOption, { key: 'Escape' })
  expect(trigger.getAttribute('aria-expanded')).toBe('false')

  addedKey = true
  fireEvent.click(trigger)
  await refreshRequested.promise
  expect(screen.getByRole('menu').textContent).toContain('加载中')
  expect(screen.queryByRole('menuitem', { name: currentKey.name })).toBeNull()
  finishRefresh()
  expect(await screen.findByRole('menuitem', { name: '新建密钥' })).toBeTruthy()
  expect(screen.getByRole('menu').textContent).not.toContain('sk-xxxxxx')
})

it('starts browser sign-in from the API key row and keeps the account page in sync', async () => {
  const client = await accountRuntime()
  const session = client.sessions.retainFor(client.ctx, await client.sessions.add({ id: 'key-login' }))
  await session.ready
  await client.declare({
    'conversation.input.model.options': { kind: 'list', scope: 'session' },
    'settings.section': { kind: 'list', scope: 'root' },
  })
  const open = vi.spyOn(window, 'open').mockReturnValue(null)
  onTestFinished(() => { open.mockRestore() })
  const path = '/api/zhengshuyun/account'
  const attempt = { phase: 'waiting-browser', id: 'login', authorizeUrl: 'https://example.com/authorize' }
  const result = Promise.withResolvers<Response>()
  const signedIn = { status: 'credential-stored', account: { name: '测试账号' }, activeKey: { source: 'default', id: 11 } }
  const fetch = vi.fn((url: string, init?: RequestInit) => {
    if (url === path) return Response.json({ status: 'signed-out', attempt: init?.method === 'POST' ? attempt : null })
    if (url === path + '?wait=login') return result.promise
    if (url === path + '?wallet') return Response.json(signedIn)
    if (url === path + '?keys') return Response.json({ ...signedIn, keyOptionsStatus: 'ready', keys: [] })
    throw new Error(`Unexpected account request: ${url}`)
  })
  await client.mount(desktopBrand(fetch))
  const controls = { locked: false, dismiss: vi.fn(), reportFailure: vi.fn(), openPane: vi.fn() }
  const summary = client.renderSlot('conversation.input.model.options', controls, { session })
  const settings = client.renderSlot('settings.section', { close: vi.fn() }, { only: 'account' })
  expect(await settings.view.findByRole('button', { name: '登录' })).toBeTruthy()
  fireEvent.click(await summary.view.findByRole('menuitem', { name: /API 密钥.*登录整数云/ }))
  await waitFor(() => { expect(open).toHaveBeenCalledExactlyOnceWith(attempt.authorizeUrl, '_blank', 'noopener,noreferrer') })
  expect(controls.dismiss).toHaveBeenCalledOnce()
  expect(controls.openPane).not.toHaveBeenCalled()
  expect(summary.view.getByRole('menuitem', { name: /正在登录/ }).hasAttribute('disabled')).toBe(true)
  expect(fetch.mock.calls.some(([url]) => url === path + '?keys')).toBe(false)
  result.resolve(Response.json(signedIn))
  expect(await summary.view.findByRole('menuitem', { name: /API 密钥.*默认密钥/ })).toBeTruthy()
  expect(await settings.view.findByRole('button', { name: '切换密钥' })).toBeTruthy()
})

it('shares the selected key between the composer and account settings without publishing a rejected selection', async () => {
  const client = await accountRuntime()
  const session = client.sessions.retainFor(client.ctx, await client.sessions.add({ id: 'key-menu' }))
  await session.ready
  await client.declare({
    'conversation.input.model.options': { kind: 'list', scope: 'session' },
    'conversation.input.model.pane': { kind: 'keyed', scope: 'session' },
    'settings.section': { kind: 'list', scope: 'root' },
  })
  const path = '/api/zhengshuyun/account'
  const keys = [
    { source: 'default', id: 11, status: 'ready', quotaBalance: null },
    { source: 'assigned', id: 12, status: 'ready', ownerName: '项目组', name: '项目额度', quotaBalance: '52.00', masked: 'sk-xxxxxx' },
    { source: 'owned', id: 13, status: 'expired', name: '旧密钥' },
  ]
  let activeKey = { source: 'default', id: 11 }
  const read = () => ({ status: 'credential-stored', account: { name: '测试账号' }, activeKey, links: { keyUrl: 'https://example.com/console/api-keys' } })
  const fetch = vi.fn((url: string, init?: RequestInit) => {
    if (url === path || url === path + '?wallet') return Response.json(read())
    if (url === path + '?keys') return Response.json({ ...read(), keyOptionsStatus: 'ready', keys })
    if (url === path + '?key') {
      const choice = { source: 'assigned', id: 12 }
      if (init?.body !== JSON.stringify(choice)) return Response.json({ ...read(), switchStatus: 'no-models' })
      activeKey = choice
      return Response.json({ ...read(), switchStatus: 'ready' })
    }
    throw new Error(`Unexpected account request: ${url}`)
  })
  await client.mount(desktopBrand(fetch))
  const controls = { locked: false, dismiss: vi.fn(), reportFailure: vi.fn() }
  const openPane = vi.fn()
  const summary = client.renderSlot('conversation.input.model.options', { ...controls, openPane }, { session })
  const entry = await summary.view.findByRole('menuitem', { name: /API 密钥.*默认密钥/ })
  expect(fetch.mock.calls.some(([url]) => url === path + '?keys')).toBe(false)
  fireEvent.click(entry)
  const entryKey = entry.dataset.modelMenuPane!
  expect(openPane).toHaveBeenCalledWith({ key: entryKey, title: 'API 密钥' })
  const pane = client.renderSlot('conversation.input.model.pane', controls, { session, entryKey })
  const assigned = await pane.view.findByRole('menuitemradio', { name: /项目额度.*52\.00/ })
  expect(pane.view.getByRole('group', { name: '项目组' }).contains(assigned)).toBe(true)
  expect(pane.view.getByRole('menuitemradio', { name: /旧密钥.*已过期/ }).hasAttribute('disabled')).toBe(true)
  expect(pane.container.textContent).not.toContain('sk-')
  expect(pane.view.getByRole('menuitem', { name: '管理密钥' })).toBeTruthy()
  fireEvent.click(assigned)
  await summary.view.findByRole('menuitem', { name: /API 密钥.*项目额度/ })
  expect(activeKey).toEqual({ source: 'assigned', id: 12 })
  expect(controls.dismiss).toHaveBeenCalledTimes(1)
  const settings = client.renderSlot('settings.section', { close: vi.fn() }, { only: 'account' })
  expect(await settings.view.findByText('项目额度')).toBeTruthy()
  fireEvent.click(await pane.view.findByRole('menuitemradio', { name: /默认密钥/ }))
  await waitFor(() => { expect(controls.reportFailure).toHaveBeenCalledWith('切换失败：无可用的工具调用模型') })
  expect(settings.view.getByText('项目额度')).toBeTruthy()
  expect(pane.view.getByRole('menuitemradio', { checked: true }).textContent).toContain('项目额度')
})

it('retries the composer key list and clears the selected name on sign-out', async () => {
  const client = await accountRuntime()
  const session = client.sessions.retainFor(client.ctx, await client.sessions.add({ id: 'key-retry' }))
  await session.ready
  await client.declare({
    'conversation.input.model.options': { kind: 'list', scope: 'session' },
    'conversation.input.model.pane': { kind: 'keyed', scope: 'session' },
  })
  const activeKey = { source: 'owned', id: 8 }
  const name = '开发环境专用密钥'.repeat(5)
  const state = { status: 'credential-stored', account: { name: '测试账号' }, activeKey }
  let signedOut = false
  let retry = true
  await client.mount(desktopBrand((url) => {
    if (signedOut) return Response.json({ status: 'signed-out', modelStatus: 'expired' })
    if (!url.endsWith('?keys')) return Response.json(state)
    if (retry) return Response.json({ ...state, keyOptionsStatus: 'retry' })
    return Response.json({ ...state, keyOptionsStatus: 'ready', keys: [{ ...activeKey, name, status: 'ready' }] })
  }))
  const controls = { locked: false, dismiss: vi.fn(), reportFailure: vi.fn() }
  const summary = client.renderSlot('conversation.input.model.options', { ...controls, openPane: vi.fn() }, { session })
  const entry = await summary.view.findByRole('menuitem', { name: /API 密钥/ })
  fireEvent.click(entry)
  const pane = client.renderSlot('conversation.input.model.pane', controls, { session, entryKey: entry.dataset.modelMenuPane! })
  const retryButton = await pane.view.findByRole('menuitem', { name: '重试' })
  retry = false
  fireEvent.click(retryButton)
  expect((await pane.view.findByRole('menuitemradio', { checked: true })).textContent).toContain(name)
  expect(summary.view.getByTitle(name)).toBeTruthy()
  signedOut = true
  await react.act(async () => { client.remote.emit('credentials/record-updated', ['zhengshuyun-brand/logto-test']) })
  expect(summary.view.queryByTitle(name)).toBeNull()
  expect(summary.view.getByRole('menuitem', { name: /API 密钥.*重新登录/ })).toBeTruthy()
  expect(pane.view.getByRole('button', { name: '重新登录' })).toBeTruthy()
})

it('opens the toolbox from the sidebar and offers referral rewards only in the account menu', async () => {
  const client = await accountRuntime()
  const open = vi.spyOn(window, 'open').mockReturnValue(null)
  onTestFinished(() => { open.mockRestore() })
  const { panelInfo } = client
  type PanelId = ReturnType<typeof panelInfo.getSnapshot>['activePanelId']
  const selectPanel = (activePanelId: PanelId) => { panelInfo.set({ activePanelId }) }
  client.ctx.provide('layout', {
    panelInfo, selectPanel, beginNavigation: vi.fn(), toggleSidebar: vi.fn(), openRightbar: vi.fn(), closeRightbar: vi.fn(),
  })
  await client.declare({
    'sidebar.panellist': { kind: 'list', scope: 'root' },
    'settings.launcher': { kind: 'single', scope: 'root' },
    main: { kind: 'keyed', scope: 'root' },
  })
  await client.mount(desktopBrand(() => Response.json({ status: 'signed-out' })))
  const entryKey = 'zhengshuyun-toolbox' as PanelId
  const links = client.slots.entries('sidebar.panellist')
  expect(links.map(entry => resolveSlotLabel(entry.options.label))).toEqual(['工具箱'])
  expect(client.slots.entries('main').map(entry => entry.options.key)).toContain(entryKey)
  selectPanel('plugins' as PanelId)
  expect(open).not.toHaveBeenCalled()
  selectPanel(entryKey)
  expect(open).toHaveBeenCalledExactlyOnceWith('https://zhengshuyun.com/tools', '_blank', 'noopener,noreferrer')
  expect(panelInfo.getSnapshot().activePanelId).toBe('plugins')
  selectPanel(null)
  const { view } = client.renderSlot('settings.launcher', { wide: true, settingsOpen: false, openSettings: vi.fn(), openOnboarding: vi.fn() })
  fireEvent.click(await view.findByRole('button', { name: '未登录' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: '邀请奖励' }))
  expect(open).toHaveBeenCalledTimes(2)
  expect(open).toHaveBeenLastCalledWith('https://zhengshuyun.com/console/referral', '_blank', 'noopener,noreferrer')
  expect(panelInfo.getSnapshot().activePanelId).toBeNull()
})

it.each([false, true])('hides channel controls and follows desktop update availability (%s)', async (updates) => {
  const client = await accountRuntime()
  const name = 'settings.general.group.updates.item'
  await client.declare({ [name]: { kind: 'list', scope: 'root' } })
  await client.mount({
    inject: ['slots', 'locale'],
    apply(ctx) {
      ctx.effect(() => ctx.locale.register('settings', 'zh', { 'general.currentVersion': '当前版本：{version}' }))
      ctx.slots.inject(name, function* () {
        yield ctx.slots.register({ name, id: 'desktop-update-channel', order: 100 }, () => '通道选择')
        yield ctx.slots.register({ name, id: 'current-version', order: 101 }, () => '解锁通道')
      })
    },
  })
  await client.mount(desktopBrand(() => Response.json({ status: 'signed-out' }), { open: vi.fn() }, { version: '1.4.0', updates }))
  const { view } = client.renderSlot(name, {})
  expect(view.queryByText('通道选择')).toBeNull()
  expect(view.queryByText('解锁通道')).toBeNull()
  expect(view.getByText('当前版本：1.4.0')).toBeTruthy()
  expect(view.queryByRole('button', { name: '检查更新' }) !== null).toBe(updates)
})

it('opens the native updater from the account menu and general settings', async () => {
  const client = await accountRuntime()
  await client.declare({
    'settings.launcher': { kind: 'single', scope: 'root' },
    'settings.general.group.updates.item': { kind: 'list', scope: 'root' },
  })
  const open = vi.fn(() => Promise.resolve())
  await client.mount(desktopBrand(() => Response.json({ status: 'signed-out' }), { open }, { version: '1.4.0', updates: true }))
  const { view } = client.renderSlot('settings.launcher', { wide: true, settingsOpen: false, openSettings: vi.fn(), openOnboarding: vi.fn() })
  fireEvent.click(await view.findByRole('button', { name: '未登录' }))
  fireEvent.click(await screen.findByRole('menuitem', { name: '检查更新' }))
  expect(open).toHaveBeenCalledTimes(1)
  const settings = client.renderSlot('settings.general.group.updates.item', {})
  fireEvent.click(settings.view.getByRole('button', { name: '检查更新' }))
  expect(open).toHaveBeenCalledTimes(2)
})

it('loads managed providers on demand and removes them when ownership or connection changes', async () => {
  const client = await accountRuntime()
  const generation = store.createSnapshotStore<{ id: number } | undefined>({ id: 1 })
  client.ctx.provide('connection', { generation })
  let settingsNs = 'zhengshuyun-brand'
  const listConfigurableProviders = vi.fn(async () => ({
    ok: true, value: [{ provider: 'zhengshuyun', displayName: '整数云「Chat 协议」', settingsNs, settingsPath: [] }],
  }))
  const listProviders = async () => ({ ok: true, value: [{ id: 'zhengshuyun' }] })
  client.remote.provideNamespaces({ llm: { listProviders, listConfigurableProviders } })
  await client.declare({ 'settings.models.footer': { kind: 'list', scope: 'root' } })
  await client.mount(desktopBrand(() => Response.json({ status: 'signed-out' })))
  expect(listConfigurableProviders).not.toHaveBeenCalled()
  const { view } = client.renderSlot('settings.models.footer', {})
  expect((await view.findByRole('listitem')).textContent).toBe('整数云「Chat 协议」')
  await react.act(async () => { generation.set(undefined) })
  expect(view.queryByRole('list')).toBeNull()
  await react.act(async () => { generation.set({ id: 2 }) })
  expect(view.getByRole('listitem').textContent).toBe('整数云「Chat 协议」')
  settingsNs = 'third-party'
  await react.act(async () => { client.remote.emit('llm/adapters-updated', []) })
  expect(listConfigurableProviders).toHaveBeenCalledTimes(3)
  expect(view.queryByRole('list')).toBeNull()
})
