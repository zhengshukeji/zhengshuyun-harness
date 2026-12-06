import { createHash } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import AgentDefaultModel from '@deepseek-ai/dsh-agent-default-model'
import { ConnectionAuthentication, HostConnectionService } from '@deepseek-ai/dsh-client-connection'
import { credentialRef, parseCredentialKey } from '@deepseek-ai/dsh-credentials'
import LocalCredentialProvider from '@deepseek-ai/dsh-credentials-local'
import { LlmRuntime } from '@deepseek-ai/dsh-llm'
import * as PiAi from '@deepseek-ai/dsh-llm-pi-ai'
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'
import { apply } from '../../../downstream/zhengshuyun-brand/index.js'

const id = 'test-logto-app'
const grantKey = parseCredentialKey(`zhengshuyun-brand/logto-${createHash('sha256').update(id).digest('hex')}`)
const managedKey = credentialRef(`DSH_ZHENGSHUYUN_${createHash('sha256').update('https://zhengshuyun.com/v1').digest('hex').toUpperCase()}_7`)
const manualKey = credentialRef('ZHENGSHUYUN_MANUAL_API_KEY')
const platform = (data: object): Response => Response.json({ code: 'SUCCESS', data })
const token = (): Response => Response.json({ access_token: 'access', refresh_token: 'rotated', expires_in: 3600 })
const catalog = (): Response => Response.json({ data: [{ id: 'deepseek-flash', display_name: 'DeepSeek Flash' }] })

async function modelFinish(llm: LlmRuntime) {
  for await (const chunk of llm.stream({ provider: 'zhengshuyun', model: 'deepseek-flash', messages: [] })) {
    if (chunk.type === 'finish') return chunk
  }
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function boot(fetch: (url: URL, signal: AbortSignal, headers: Headers) => Promise<Response> | Response) {
  vi.stubEnv('ELECTRON_RUN_AS_NODE', '1')
  vi.stubEnv('DSH_DESKTOP_DEV_APP', '1')
  vi.stubEnv('ZHENGSHUYUN_LOGTO_CLIENT_ID', id)
  vi.stubEnv('ZHENGSHUYUN_API_ORIGIN', undefined)
  vi.stubEnv('DSH_CLIENT_VERSION', 'test')
  vi.stubGlobal('fetch', (url: URL | string, init: RequestInit) => fetch(new URL(url), init.signal!, new Headers(init.headers)))
  const directory = await mkdtemp(join(tmpdir(), 'dsh-zhengshuyun-account-'))
  const ctx = new Context()
  onTestFinished(async () => {
    await ctx.fiber.dispose()
    await rm(directory, { recursive: true, force: true })
  })
  await ctx.plugin((scope) => {
    new ConnectionAuthentication(scope)
    new HostConnectionService(scope, [])
  })
  await ctx.plugin(LocalCredentialProvider, { path: join(directory, 'credentials.yaml'), watch: false })
  await ctx.plugin(AgentDefaultModel, { provider: 'deepseek-official', model: 'deepseek-flash' })
  await ctx.plugin(LlmRuntime)
  await ctx.plugin(PiAi, { providers: {} })
  const credentials = ctx.get('credentials')!
  await credentials.modifyRecord(grantKey, async () => ({ kind: 'grant', payload: { refreshToken: 'previous', managedKeyId: 7 } }))
  await credentials.set(managedKey, 'sk-desktop')
  await credentials.set(manualKey, 'sk-user')
  const plugin = ctx.plugin({ inject: ['connection', 'credentials'], apply })
  onTestFinished(() => plugin.dispose())
  await plugin
  const connection = ctx.get('connection') as HostConnectionService
  const handler = connection.createSharedFetchHandler('/api')
  const request = (query = '', method = 'GET'): Promise<Response> => handler.fetch(
    new Request(`http://test/api/zhengshuyun/account${query}`, { method }), connection.browserPeer,
  )
  const llm = ctx.get('llm')!
  return { credentials, llm, request, connected: () => llm.listProviders().some(provider => provider.id === 'zhengshuyun') }
}

it('clears the managed key even when a Logto refresh settles during sign-out', async () => {
  const refreshStarted = Promise.withResolvers<undefined>()
  const refreshAborted = Promise.withResolvers<undefined>()
  const release = Promise.withResolvers<Response>()
  const app = await boot(async (url, signal) => {
    expect(url.href).toBe('https://auth.zhengshuyun.com/oidc/token')
    signal.addEventListener('abort', () => { refreshAborted.resolve(undefined) }, { once: true })
    refreshStarted.resolve(undefined)
    return release.promise
  })
  onTestFinished(() => { release.resolve(token()) })
  await refreshStarted.promise
  const logout = app.request('?logout', 'POST')
  await refreshAborted.promise
  release.resolve(token())
  expect(await (await logout).json()).toMatchObject({ status: 'signed-out', modelStatus: 'idle' })
  expect(await app.credentials.readRecord(grantKey)).toBeUndefined()
  expect(await app.credentials.resolve(managedKey)).toBeUndefined()
  expect(await app.credentials.resolve(manualKey)).toMatchObject({ value: 'sk-user' })
  expect(app.connected()).toBe(false)
})

it('withdraws the previous account immediately and discards a late catalog during switch', async () => {
  const listingStarted = Promise.withResolvers<undefined>()
  const listingAborted = Promise.withResolvers<undefined>()
  const release = Promise.withResolvers<Response>()
  let listings = 0
  const app = await boot((url, signal) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    expect(url.href).toBe('https://zhengshuyun.com/v1/models')
    if (++listings === 1) return catalog()
    signal.addEventListener('abort', () => { listingAborted.resolve(undefined) }, { once: true })
    listingStarted.resolve(undefined)
    return release.promise
  })
  onTestFinished(() => { release.resolve(catalog()) })
  expect(await (await app.request('?models')).json()).toMatchObject({ modelStatus: 'ready' })
  expect(app.connected()).toBe(true)
  const retry = app.request('?retry', 'POST')
  await listingStarted.promise
  const switching = app.request('?switch', 'POST')
  await listingAborted.promise
  expect(app.connected()).toBe(false)
  expect(await modelFinish(app.llm)).toMatchObject({
    type: 'finish', reason: { kind: 'error', failure: { code: 'MISSING_CREDENTIAL' } },
  })
  release.resolve(catalog())
  await retry
  const { attempt } = await (await switching).json() as { attempt: { id: string; authorizeUrl: string } }
  expect(new URL(attempt.authorizeUrl).searchParams.get('prompt')).toBe('login consent')
  expect(await app.credentials.readRecord(grantKey)).toBeUndefined()
  expect(await app.credentials.resolve(managedKey)).toBeUndefined()
  expect(app.connected()).toBe(false)
  expect(await (await app.request(`?cancel=${attempt.id}`, 'POST')).json()).toMatchObject({
    status: 'signed-out', attempt: { phase: 'cancelled' },
  })
})

it('links a disabled desktop key to key management and recovers after retry', async () => {
  let status = 'DISABLED'
  const app = await boot((url) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status, id: 7, plaintextApiKey: 'sk-desktop' })
    expect(url.href).toBe('https://zhengshuyun.com/v1/models')
    return catalog()
  })
  expect(await (await app.request('?models')).json()).toMatchObject({
    status: 'credential-stored', modelStatus: 'key', links: { keyUrl: 'https://zhengshuyun.com/console/api-keys' },
  })
  expect(app.connected()).toBe(false)
  status = 'ACTIVE'
  expect(await (await app.request('?retry', 'POST')).json()).toMatchObject({ modelStatus: 'ready' })
  expect(app.connected()).toBe(true)
  expect(app.llm.listProviders().find(provider => provider.id === 'zhengshuyun')?.name).toBe('整数云')
})

it('groups Gemini streaming models and sends native requests with the desktop key', async () => {
  const capabilities = { supportsToolCall: true }
  const app = await boot((url, _signal, headers) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    if (url.pathname === '/v1/models') return Response.json({ data: [
      { id: 'deepseek-flash' },
      { id: 'gemini-both', capabilities, supported_endpoints: ['/v1/chat/completions', '/v1beta/models/{model}:streamGenerateContent'] },
      { id: 'gemini-sync-only', capabilities, supported_endpoints: ['/v1beta/models/{model}:generateContent'] },
    ] })
    expect(url.href).toBe('https://zhengshuyun.com/v1beta/models/gemini-both:streamGenerateContent?alt=sse')
    expect(headers.get('x-goog-api-key')).toBe('sk-desktop')
    const chunk = { candidates: [{ content: { role: 'model', parts: [{ text: 'hello' }] }, finishReason: 'STOP', index: 0 }] }
    return new Response(`data: ${JSON.stringify(chunk)}\n\n`, { headers: { 'content-type': 'text/event-stream' } })
  })

  await app.request('?models')
  expect(app.llm.listProviders().find(provider => provider.id === 'zhengshuyun-gemini')?.name).toBe('整数云 [Gemini 协议]')
  expect((await app.llm.listModels('zhengshuyun-gemini')).map(model => model.id)).toEqual(['gemini-both'])
  expect((await app.llm.listModels('zhengshuyun')).map(model => model.id)).toEqual(['deepseek-flash', 'gemini-both'])

  const chunks = []
  for await (const chunk of app.llm.stream({
    provider: 'zhengshuyun-gemini', model: 'gemini-both',
    messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }],
  })) {
    chunks.push(chunk)
  }
  expect(chunks.at(-1)).toMatchObject({ type: 'finish', reason: { kind: 'stop' } })
})

it('keeps the last model catalog and key until a new catalog loads successfully', async () => {
  let renewal: 'ready' | 'expired' | 'disabled' | 'unauthorized' | 'unavailable' | 'empty' = 'ready'
  const app = await boot((url) => {
    if (url.pathname === '/oidc/token') {
      return renewal === 'expired' ? Response.json({ error: 'invalid_grant' }, { status: 400 }) : token()
    }
    if (url.pathname.endsWith('/provision')) {
      if (renewal === 'expired') return new Response(null, { status: 401 })
      if (renewal === 'disabled') return platform({ status: 'DISABLED', id: 7 })
      return platform({ status: 'ACTIVE', id: renewal === 'ready' ? 7 : 8, plaintextApiKey: renewal === 'ready' ? 'sk-desktop' : 'sk-new' })
    }
    if (renewal === 'unauthorized') return Response.json({ error: { message: 'Key 无效' } }, { status: 401 })
    if (renewal === 'unavailable') return new Response(null, { status: 503 })
    if (renewal === 'empty') return Response.json({ data: [] })
    return catalog()
  })
  await app.request('?models')
  for (const [failure, status] of [['expired', 'retry'], ['disabled', 'key'], ['unauthorized', 'key'], ['unavailable', 'retry']] as const) {
    renewal = failure
    expect(await (await app.request('?retry', 'POST')).json()).toMatchObject({ status: 'credential-stored', modelStatus: status })
    expect((await app.llm.listModels('zhengshuyun')).map(model => model.id)).toEqual(['deepseek-flash'])
    expect(await app.credentials.resolve(managedKey)).toMatchObject({ value: 'sk-desktop' })
    expect(await app.credentials.readRecord(grantKey)).toMatchObject({ payload: { managedKeyId: 7 } })
  }
  renewal = 'empty'
  expect(await (await app.request('?retry', 'POST')).json()).toMatchObject({ modelStatus: 'no-models' })
  expect(app.connected()).toBe(false)
  expect(await app.credentials.resolve(managedKey)).toBeUndefined()
})

it('offers wallet top-up only for the wallet form of a gateway quota error', async () => {
  let message = '钱包可用余额不足：本次请求需预冻结 1 元'
  const app = await boot((url) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    if (url.pathname === '/v1/models') return catalog()
    expect(url.href).toBe('https://zhengshuyun.com/v1/chat/completions')
    return Response.json({ error: { message, code: 'insufficient_quota', type: 'insufficient_quota' } }, { status: 402 })
  })
  await app.request('?models')
  expect(await modelFinish(app.llm)).toMatchObject({ type: 'finish', reason: { kind: 'error' } })
  expect(await (await app.request()).json()).toMatchObject({
    modelStatus: 'balance', links: { topUpUrl: 'https://zhengshuyun.com/console/wallet' },
  })
  message = 'API Key 剩余额度不足'
  await modelFinish(app.llm)
  expect(await (await app.request()).json()).toMatchObject({
    modelStatus: 'quota', links: { keyUrl: 'https://zhengshuyun.com/console/api-keys' },
  })
})
