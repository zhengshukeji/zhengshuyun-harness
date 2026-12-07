// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import type { Plugin } from '@deepseek-ai/cordis'
import { LocaleRuntime } from '@deepseek-ai/dsh-client-locale/client'
import * as store from '@deepseek-ai/dsh-client-store'
import { SlotTestRuntime } from '@deepseek-ai/dsh-client-test-runtime'
import * as primitives from '@deepseek-ai/dsh-client-ui-primitives/client'
import * as react from 'react'
import { expect, it, onTestFinished, vi } from 'vitest'

const bundle = readFileSync('downstream/zhengshuyun-brand/client.js', 'utf8')
const modules = { react, '@deepseek-ai/dsh-client-store': store, '@deepseek-ai/dsh-client-ui-primitives': primitives }

function desktopBrand(fetch: (path: string) => Response | Promise<Response>): Plugin {
  const load = vi.fn<(bundle: { factory(require: (name: keyof typeof modules) => object): Plugin }) => void>()
  runInNewContext(bundle, {
    window: { __ModuleLoader__: { load } }, location: new URL('dsh-app://app/'), document, fetch, AbortController, console,
  })
  return load.mock.calls[0]![0].factory(name => modules[name])
}

it('shows the welcome sign-in avatar and nickname without opening the account menu, even if startup finishes last', async () => {
  const client = await SlotTestRuntime.create()
  onTestFinished(() => client.dispose())
  const locale = new LocaleRuntime(client.ctx)
  client.ctx.provide('locale', locale)
  client.slots.installLocale(locale)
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
