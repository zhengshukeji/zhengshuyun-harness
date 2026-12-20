// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import type { Plugin } from '@deepseek-ai/cordis'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import * as store from '@deepseek-ai/dsh-client-store'
import { SlotTestRuntime, usePinnedBrowserLanguages } from '@deepseek-ai/dsh-client-test-runtime'
import * as primitives from '@deepseek-ai/dsh-client-ui-primitives/client'
import { fireEvent, screen } from '@testing-library/react'
import * as react from 'react'
import { expect, it, onTestFinished, vi } from 'vitest'
import { buildDesktopBrandClient } from '../../../zhengshuyun/dsh-brand/desktop-build.mjs'

const bundle = readFileSync(buildDesktopBrandClient(), 'utf8')
const modules = { react, '@deepseek-ai/dsh-client-store': store, '@deepseek-ai/dsh-client-ui-primitives': primitives }

usePinnedBrowserLanguages('zh-CN')

function desktopBrand(fetch: (path: string) => Response | Promise<Response>, updates?: object): Plugin {
  const load = vi.fn<(bundle: { factory(require: (name: keyof typeof modules) => object): Plugin }) => void>()
  runInNewContext(bundle, {
    window: { __ModuleLoader__: { load }, dshDesktop: { protocolVersion: 1, updates } },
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
  const trigger = await view.findByRole('button', { name: currentKey.name })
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

it.each([true, false])('shows one signed Mac update shortcut in the sidebar (wide=%s)', async (wide) => {
  const client = await accountRuntime()
  await client.declare({
    'settings.launcher': { kind: 'single', scope: 'root' },
    'sidebar.footer.action': { kind: 'list', scope: 'root' },
    'shell.overlay': { kind: 'list', scope: 'root' },
  })
  const release = { id: 'release', releaseNotes: [], size: 100 }
  const update = { version: '1.4.0', release }
  let publish: (value: typeof update & { phase: string }) => void
  const download = vi.fn()
  const requestInstall = vi.fn()
  const updates = {
    open: vi.fn(),
    brand: { dmg: true, onShow: () => vi.fn(), download, requestInstall },
    status: async () => ({ ...update, phase: 'available' }),
    subscribe(listener: typeof publish) { publish = listener; return vi.fn() },
  }
  await client.mount(desktopBrand(() => Response.json({ status: 'signed-out' }), updates))
  client.renderSlot('settings.launcher', { wide, settingsOpen: false, openSettings: vi.fn(), openOnboarding: vi.fn() })
  client.renderSlot('sidebar.footer.action', { wide })
  const shortcut = await screen.findByRole('button', { name: '发现新版本 1.4.0，点击下载更新' })
  expect(shortcut.textContent).toBe(wide ? '立即更新' : '')
  fireEvent.click(shortcut)
  expect(download).toHaveBeenCalledWith(release.id)
  publish!({ ...update, phase: 'ready' })
  const ready = await screen.findByRole('button', { name: '版本 1.4.0 已准备好，点击查看安装选项' })
  expect(ready.textContent).toBe(wide ? '去安装' : '')
  client.renderSlot('shell.overlay', {}, { only: 'zhengshuyun-desktop-update-dialog' })
  expect(await screen.findByText(/退出后会打开安装包/)).toBeTruthy()
  expect(screen.queryByText(/重启/)).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '稍后安装' }))
  expect(requestInstall).not.toHaveBeenCalled()
  fireEvent.click(ready)
  fireEvent.click(await screen.findByRole('button', { name: '继续安装…' }))
  expect(requestInstall).toHaveBeenCalledWith(release.id)
})
