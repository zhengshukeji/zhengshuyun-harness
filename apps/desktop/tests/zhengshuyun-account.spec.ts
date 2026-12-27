import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import AgentDefaultModel from '@deepseek-ai/dsh-agent-default-model'
import { brandString } from '@deepseek-ai/dsh-brand'
import { ConnectionAuthentication, HostConnectionService } from '@deepseek-ai/dsh-client-connection'
import { credentialRef, parseCredentialKey } from '@deepseek-ai/dsh-credentials'
import LocalCredentialProvider from '@deepseek-ai/dsh-credentials-local'
import { LlmRuntime, type ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import * as PiAi from '@deepseek-ai/dsh-llm-pi-ai'
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'
import { logtoClientId } from '../../../zhengshuyun/dsh-brand/identity.mjs'
import { apply } from '../../../zhengshuyun/dsh-brand/index.js'
import { configurationFixture } from '../../../packages/settings/settings/tests/configuration-fixture.ts'
import { connectLogtoAccount } from '../src/zhengshuyun/welcome-account.ts'

const id = 'test-logto-app'
const keyForClient = (clientId: string) => parseCredentialKey(`zhengshuyun-brand/logto-${createHash('sha256').update(clientId).digest('hex')}`)
const grantKey = keyForClient(id)
const managedKey = credentialRef(`DSH_ZHENGSHUYUN_${createHash('sha256').update('https://zhengshuyun.com/v1').digest('hex').toUpperCase()}_7`)
const manualKey = credentialRef('ZHENGSHUYUN_MANUAL_API_KEY')
const platform = (data: object): Response => Response.json({ code: 'SUCCESS', data })
const token = (): Response => Response.json({ access_token: 'access', refresh_token: 'rotated', expires_in: 3600 })
const textCapabilities = { supportsToolCall: true, inputModalities: ['text'] }
const chatModel = { id: 'deepseek-flash', capabilities: textCapabilities, supported_endpoints: ['/v1/chat/completions'] }
const catalog = (): Response => Response.json({ data: [{ ...chatModel, display_name: 'DeepSeek Flash' }] })

async function modelFinish(llm: LlmRuntime, model = 'deepseek-flash', provider = 'zhengshuyun') {
  for await (const chunk of llm.stream({ provider, model, messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }] })) {
    if (chunk.type === 'finish') return chunk
  }
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function boot(
  fetch: (url: URL, signal: AbortSignal, headers: Headers, init: RequestInit) => Promise<Response> | Response,
  profile?: Context,
) {
  vi.stubEnv('ELECTRON_RUN_AS_NODE', '1')
  vi.stubEnv('DSH_DESKTOP_DEV_APP', '1')
  vi.stubEnv('ZHENGSHUYUN_LOGTO_CLIENT_ID', id)
  const packaged = process.env.DSH_ZHENGSHUYUN_PACKAGED === '1'
  vi.stubEnv('ZHENGSHUYUN_API_ORIGIN', packaged ? 'http://127.0.0.1:9876' : undefined)
  vi.stubGlobal('fetch', (url: URL | string, init: RequestInit) => fetch(new URL(url), init.signal!, new Headers(init.headers), init))
  const directory = await mkdtemp(join(tmpdir(), 'dsh-zhengshuyun-account-'))
  const ctx = profile ?? new Context()
  onTestFinished(async () => {
    if (profile === undefined) await ctx.fiber.dispose()
    await rm(directory, { recursive: true, force: true })
  })
  await ctx.plugin((scope) => {
    new ConnectionAuthentication(scope)
    new HostConnectionService(scope, [])
  })
  const credentialFile = join(directory, 'credentials.yaml')
  await ctx.plugin(LocalCredentialProvider, { path: credentialFile, watch: false })
  if (profile === undefined) await ctx.plugin(AgentDefaultModel, { provider: 'deepseek-official', model: 'deepseek-flash' })
  await ctx.plugin(LlmRuntime)
  await ctx.plugin(PiAi, { providers: {} })
  const credentials = ctx.get('credentials')!
  await credentials.modifyRecord(packaged ? keyForClient(logtoClientId) : grantKey, async () => ({
    kind: 'grant', payload: { refreshToken: 'previous', managedKeyId: 7 },
  }))
  await credentials.set(managedKey, 'sk-desktop')
  await credentials.set(manualKey, 'sk-user')
  const start = () => ctx.plugin({ inject: ['connection', 'credentials'], apply })
  let plugin = start()
  onTestFinished(() => plugin.dispose())
  await plugin
  const connection = ctx.get('connection') as HostConnectionService
  const handler = connection.createSharedFetchHandler('/api')
  const request = (query = '', method = 'GET', body?: object): Promise<Response> => handler.fetch(
    new Request(`http://test/api/zhengshuyun/account${query}`, {
      method, ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    }), connection.browserPeer,
  )
  const llm = ctx.get('llm')!
  return {
    credentials, credentialFile, llm, request, ctx,
    connected: () => llm.listProviders().some(provider => provider.id === 'zhengshuyun'),
    async restart() {
      await plugin.dispose()
      plugin = start()
      await plugin
      await request('?models')
    },
  }
}

it('resumes the same welcome sign-in after losing the connection without repeating authorization', async () => {
  const links = { usageUrl: 'https://example.com/usage', topUpUrl: 'https://example.com/wallet' }
  const send = vi.fn<Parameters<typeof connectLogtoAccount>[2]>()
    .mockResolvedValueOnce(Response.json({ status: 'signed-out', attempt: null, links }))
    .mockResolvedValueOnce(Response.json({ status: 'signed-out', attempt: { id, phase: 'waiting-browser' }, links }))
    .mockRejectedValueOnce(new TypeError('disconnected'))
    .mockResolvedValueOnce(Response.json({ status: 'signed-out', attempt: { id, phase: 'exchanging' }, links }))
    .mockResolvedValueOnce(Response.json({ status: 'credential-stored', attempt: { id, phase: 'succeeded' }, links }))
  const account = await connectLogtoAccount('http://localhost', 'test', send, { watch: () => () => {} })
  assert(account)
  const phases: string[] = []
  const done = Promise.withResolvers<undefined>()
  onTestFinished(account.watch((state) => {
    const phase = state.attempt?.phase
    if (phase) phases.push(phase)
    if (phase === 'succeeded' || phase === 'failed') done.resolve(undefined)
  }, vi.fn(), vi.fn()))
  await account.start({ version: '1', locale: 'zh', timezoneOffsetSeconds: 0 })
  await done.promise
  expect(phases).toEqual(['waiting-browser', 'exchanging', 'succeeded'])
  expect(send.mock.calls.map(([url, init]) => (init?.method ?? 'GET') + new URL(url).search)).toEqual([
    'GET', 'POST', `GET?wait=${id}&exchange=1`, `GET?wait=${id}&exchange=1`, `GET?wait=${id}`,
  ])
})

it('cancels a disconnected login without starting a new authorization', async () => {
  const links = { usageUrl: 'https://example.com/usage', topUpUrl: 'https://example.com/wallet' }
  const send = vi.fn<Parameters<typeof connectLogtoAccount>[2]>()
    .mockResolvedValueOnce(Response.json({ status: 'signed-out', attempt: null, links }))
    .mockResolvedValueOnce(Response.json({ status: 'signed-out', attempt: { id, phase: 'waiting-browser' }, links }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ status: 'signed-out', attempt: { id, phase: 'cancelled' }, links }))
  const account = await connectLogtoAccount('http://localhost', 'test', send, { watch: () => () => {} })
  assert(account)
  const listener = vi.fn()
  onTestFinished(account.watch(listener, vi.fn(), vi.fn()))
  const { attempt } = await account.start({ version: '1', locale: 'zh', timezoneOffsetSeconds: 0 })
  assert(attempt)
  const waiting = send.mock.calls[2]![1]!.signal!
  expect(waiting.aborted).toBe(false)
  await account.cancel(attempt.id)
  expect(waiting.aborted).toBe(true)
  expect(listener).toHaveBeenLastCalledWith(expect.objectContaining({ attempt: { id, phase: 'cancelled' } }))
})

it('checks the latest routes again on sign-out and keeps queued messages', async () => {
  const app = await boot((url) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    return catalog()
  })
  await app.request('?models')
  const running = { status: 'running', session: { requestContext: () => ({ provider: 'zhengshuyun-messages' }) }, cancel: vi.fn() }
  const thirdParty = { ...running, session: { requestContext: () => ({ provider: 'another-provider' }) }, cancel: vi.fn() }
  const finished = { ...running, status: 'idle', cancel: vi.fn() }
  let report: (() => boolean) | undefined
  await app.ctx.plugin((scope) => {
    scope.provide('agents', { list: () => [running, thirdParty, finished] } as never)
    scope.provide('deepseekAccount', { registerRunningTaskReport(check: () => boolean) {
      report = check
      return () => { report = undefined }
    } } as never)
  })
  expect(report?.()).toBe(true)
  running.status = 'idle'
  expect(report?.()).toBe(false)
  finished.status = 'running'
  await app.request('?logout', 'POST')
  expect(finished.cancel).toHaveBeenCalledExactlyOnceWith({ kind: 'hook', reason: 'zhengshuyun/signed-out' }, { keepInbox: true })
  expect(running.cancel).not.toHaveBeenCalled()
  expect(thirdParty.cancel).not.toHaveBeenCalled()
})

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

it('keeps a failed sign-out disconnected and allows cleanup after the credential store becomes writable', async () => {
  const app = await boot((url) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    return catalog()
  })
  await app.request('?models')
  const saved = app.credentialFile + '.saved'
  await rename(app.credentialFile, saved)
  await mkdir(app.credentialFile)
  expect(await (await app.request('?logout', 'POST')).json()).toMatchObject({ status: 'signed-out', modelStatus: 'cleanup-failed' })
  expect(app.connected()).toBe(false)
  await rm(app.credentialFile, { recursive: true })
  await rename(saved, app.credentialFile)
  expect(await (await app.request('?logout', 'POST')).json()).toMatchObject({ status: 'signed-out', modelStatus: 'idle' })
  expect(await app.credentials.readRecord(grantKey)).toBeUndefined()
  expect(await app.credentials.resolve(managedKey)).toBeUndefined()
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
  expect(app.llm.listProviders().find(provider => provider.id === 'zhengshuyun')?.name).toBe('整数云「Chat 协议」')
})

it('sends the installed desktop version and rejects redirects for Integer Cloud model requests', async () => {
  vi.stubEnv('DSH_ZHENGSHUYUN_PACKAGED', '1')
  vi.stubEnv('DSH_CLIENT_VERSION', '1.2.2')
  const requests: { path: string; userAgent: string | null; redirect: RequestRedirect | undefined }[] = []
  const app = await boot((url, _signal, headers, init) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    requests.push({ path: url.pathname, userAgent: headers.get('user-agent'), redirect: init.redirect })
    if (url.pathname === '/v1/models') return catalog()
    expect(url.pathname).toBe('/v1/chat/completions')
    return Response.json({ error: { message: '模型暂不可用' } }, { status: 400 })
  })

  expect(await (await app.request('?models')).json()).toMatchObject({ modelStatus: 'ready' })
  const discovered = await app.llm.discoverModels('llm-pi-ai', {
    provider: 'zhengshuyun', api: 'openai-completions', baseURL: 'https://zhengshuyun.com/v1', apiKey: 'sk-probe',
  })
  expect(discovered).toMatchObject([{ id: 'deepseek-flash' }])
  expect(await modelFinish(app.llm)).toMatchObject({ type: 'finish', reason: { kind: 'error' } })
  expect(requests).toEqual(['/v1/models', '/v1/models', '/v1/chat/completions'].map(path => ({
    path, userAgent: 'zhengshuyun-harness/1.2.2', redirect: 'error',
  })))
})

it('groups Gemini streaming models and sends native requests with the desktop key', async () => {
  vi.stubEnv('DSH_ZHENGSHUYUN_PACKAGED', '1')
  vi.stubEnv('DSH_CLIENT_VERSION', '1.2.2')
  const capabilities = { supportsToolCall: true, reasoningEfforts: ['low', 'medium', 'high'] }
  let requestUserAgent: string | null | undefined
  let requestBody: unknown
  const app = await boot((url, _signal, headers, init) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    if (url.pathname === '/v1/models') return Response.json({ data: [
      { id: 'deepseek-flash', supported_endpoints: ['/v1/chat/completions'] },
      { ...chatModel, id: 'unconfigured-tools', capabilities: { inputModalities: ['text'] } },
      { ...chatModel, id: 'no-tools', capabilities: { ...textCapabilities, supportsToolCall: false } },
      { id: 'no-endpoint', capabilities },
      { ...chatModel, id: 'image-only', capabilities: { ...capabilities, inputModalities: ['image'] } },
      { id: 'gemini-both', capabilities, supported_endpoints: ['/v1/chat/completions', '/v1beta/models/{model}:streamGenerateContent'] },
      { id: 'gemini-sync-only', capabilities, supported_endpoints: ['/v1beta/models/{model}:generateContent'] },
    ] })
    expect(url.href).toBe('https://zhengshuyun.com/v1beta/models/gemini-both:streamGenerateContent?alt=sse')
    expect(headers.get('x-goog-api-key')).toBe('sk-desktop')
    requestUserAgent = headers.get('user-agent')
    assert(typeof init.body === 'string')
    requestBody = JSON.parse(init.body)
    const chunk = { candidates: [{ content: { role: 'model', parts: [{ text: 'hello' }] }, finishReason: 'STOP', index: 0 }] }
    return new Response(`data: ${JSON.stringify(chunk)}\n\n`, { headers: { 'content-type': 'text/event-stream' } })
  })

  await app.request('?models')
  expect(app.llm.listProviders().find(provider => provider.id === 'zhengshuyun-gemini')?.name).toBe('整数云「Gemini 协议」')
  expect((await app.llm.listModels('zhengshuyun-gemini')).map(model => model.id)).toEqual(['gemini-both'])
  expect((await app.llm.listModels('zhengshuyun')).map(model => model.id))
    .toEqual(['deepseek-flash', 'unconfigured-tools', 'gemini-both'])
  expect((await app.llm.resolveModelInfo('zhengshuyun-gemini', 'gemini-both')).inputModalities).toEqual(['text'])

  const chunks = []
  for await (const chunk of app.llm.stream({
    provider: 'zhengshuyun-gemini', model: 'gemini-both',
    messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }],
  })) {
    chunks.push(chunk)
  }
  expect(chunks.at(-1)).toMatchObject({ type: 'finish', reason: { kind: 'stop' } })
  expect(requestUserAgent).toContain('zhengshuyun-harness/1.2.2')
  expect(requestBody).toMatchObject({ generationConfig: { thinkingConfig: { thinkingLevel: 'HIGH' } } })
  expect(requestBody).not.toHaveProperty('generationConfig.thinkingConfig.thinkingBudget')
})

it('uses the highest-priority supported reasoning level and keeps explicit session choices', async () => {
  const cases = [
    ['with-high-and-max', ['low', 'medium', 'high', 'xhigh', 'max'], 'high'],
    ['with-high', ['low', 'medium', 'high'], 'high'],
    ['with-xhigh', ['medium', 'xhigh', 'max'], 'xhigh'],
    ['with-max', ['none', 'medium', 'max'], 'max'],
    ['with-medium', ['low', 'medium'], 'medium'],
    ['with-low', ['none', 'minimal', 'low'], 'low'],
    ['with-minimal', ['minimal'], 'minimal'],
    ['without-reasoning', [], undefined],
  ] as const
  const completionBodies: unknown[] = []
  const app = await boot((url, _signal, _headers, init) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    if (url.pathname === '/v1/models') {
      return Response.json({ data: cases.map(([model, reasoningEfforts]) => ({
        ...chatModel, id: model, capabilities: { ...textCapabilities, reasoningEfforts },
      })) })
    }
    expect(url.pathname).toBe('/v1/chat/completions')
    assert(typeof init.body === 'string')
    completionBodies.push(JSON.parse(init.body))
    return Response.json({ error: { message: '请求结束' } }, { status: 400 })
  })
  await app.request('?models')
  const provider = 'zhengshuyun'
  for (const [model, , expected] of cases) {
    expect((await app.llm.resolveModelInfo(provider, model)).reasoning?.defaultEffort).toBe(expected)
  }
  const model = 'with-high-and-max'
  await modelFinish(app.llm, model)
  const manual = await app.llm.prepareCall({ provider, model, reasoningEffort: brandString<ReasoningEffortId>('low') })
  for await (const chunk of manual.stream({ ...manual.config, messages: [] })) {
    if (chunk.type === 'finish') break
  }
  expect(completionBodies).toMatchObject([{ reasoning_effort: 'high' }, { reasoning_effort: 'low' }])
  const disabled = await app.llm.prepareCall({
    provider, model: 'with-max', reasoningEffort: brandString<ReasoningEffortId>('off'),
  })
  expect(disabled.config.reasoningEffort).toBe('off')
})

it('withdraws the catalog and asks for sign-in when model sync receives invalid_grant', async () => {
  let expired = false
  const app = await boot((url) => {
    if (url.pathname === '/oidc/token') return expired ? Response.json({ error: 'invalid_grant' }, { status: 400 }) : token()
    if (url.pathname.endsWith('/provision')) {
      return expired ? new Response(null, { status: 401 }) : platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    }
    return catalog()
  })
  await app.request('?models')
  expired = true
  expect(await (await app.request('?retry', 'POST')).json()).toMatchObject({ status: 'signed-out', modelStatus: 'expired' })
  expect(app.connected()).toBe(false)
  await vi.waitFor(async () => { expect(await app.credentials.readRecord(grantKey)).toBeUndefined() })
  expect(await app.credentials.resolve(managedKey)).toBeUndefined()
})

it('keeps the last model catalog and key until a new catalog loads successfully', async () => {
  let renewal: 'ready' | 'transient' | 'disabled' | 'unauthorized' | 'unavailable' | 'empty' = 'ready'
  const app = await boot((url) => {
    if (url.pathname === '/oidc/token') {
      return renewal === 'transient' ? new Response(null, { status: 503 }) : token()
    }
    if (url.pathname.endsWith('/provision')) {
      if (renewal === 'transient') return new Response(null, { status: 401 })
      if (renewal === 'disabled') return platform({ status: 'DISABLED', id: 7 })
      return platform({ status: 'ACTIVE', id: renewal === 'ready' ? 7 : 8, plaintextApiKey: renewal === 'ready' ? 'sk-desktop' : 'sk-new' })
    }
    if (renewal === 'unauthorized') return Response.json({ error: { message: 'Key 无效' } }, { status: 401 })
    if (renewal === 'unavailable') return new Response(null, { status: 503 })
    if (renewal === 'empty') return Response.json({ data: [] })
    return catalog()
  })
  await app.request('?models')
  for (const [failure, status] of [['transient', 'retry'], ['disabled', 'key'], ['unauthorized', 'key'], ['unavailable', 'retry']] as const) {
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

it('distinguishes quota, rate limits and invalid keys across the four gateway formats', async () => {
  let status = 402
  const message = 'API Key 剩余额度不足 sk-secret（请求 ID：req_72）'
  const app = await boot((url) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    if (url.pathname === '/v1/models') return Response.json({ data: [{
      ...chatModel,
      supported_endpoints: ['/v1/chat/completions', '/v1/responses', '/v1/messages', '/v1beta/models/{model}:streamGenerateContent'],
    }] })
    if (url.pathname === '/v1/messages') return Response.json({
      type: 'error', error: { message, type: 'rate_limit_error' }, request_id: 'req_72',
    }, { status })
    if (url.pathname.startsWith('/v1beta/')) return Response.json({ error: { code: status, message, status: 'RESOURCE_EXHAUSTED' } }, { status })
    return Response.json({ error: { message, code: 'insufficient_quota' } }, { status })
  })
  await app.request('?models')
  for (const provider of ['zhengshuyun', 'zhengshuyun-responses', 'zhengshuyun-messages', 'zhengshuyun-gemini']) {
    const result = await modelFinish(app.llm, 'deepseek-flash', provider)
    expect(result, provider).toMatchObject({
      reason: { kind: 'error', failure: {
        code: 'ACCOUNT_QUOTA', status: 402, message: '402 - API Key 剩余额度不足 [密钥已隐藏]（请求 ID：req_72）',
      } },
    })
    expect(JSON.stringify(result)).not.toContain('sk-secret')
  }
  status = 429
  expect(await modelFinish(app.llm, 'deepseek-flash', 'zhengshuyun-messages'))
    .toMatchObject({ reason: { failure: { code: 'RATE_LIMIT', status: 429 } } })
  status = 401
  expect(await modelFinish(app.llm, 'deepseek-flash', 'zhengshuyun-responses'))
    .toMatchObject({ reason: { failure: { code: 'zhengshuyun/invalid_api_key', status: 401 } } })
  expect(await (await app.request()).json()).toMatchObject({ modelStatus: 'key' })
  expect(app.connected()).toBe(false)
})

it('preserves the catalog output limit and sends reasoning efforts in the selected protocol', async () => {
  const efforts = {
    'claude-opus-5-6': ['low', 'medium', 'high', 'xhigh', 'max'],
    'claude-opus-4-5': ['low', 'medium', 'high'],
    'gemini-3-flash': ['minimal', 'high', 'xhigh', 'max'],
  }
  const requests: unknown[] = []
  const app = await boot((url, _signal, _headers, init) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    if (url.pathname !== '/v1/models') {
      assert(typeof init.body === 'string')
      requests.push(JSON.parse(init.body))
      return Response.json({ error: { message: '请求结束' } }, { status: 400 })
    }
    return Response.json({ data: Object.entries(efforts).map(([model, reasoningEfforts]) => ({
      id: model,
      capabilities: { ...textCapabilities, reasoningEfforts, contextWindow: 131072, maxOutputTokens: 65536 },
      supported_endpoints: ['/v1/chat/completions', '/v1/responses', '/v1/messages', '/v1beta/models/{model}:streamGenerateContent'],
    })) })
  })
  expect(await (await app.request('?models')).json()).toMatchObject({ modelStatus: 'select-model' })
  const info = await app.llm.resolveModelInfo('zhengshuyun', 'claude-opus-5-6')
  expect(info.defaultMaxTokens).toBe(65536)
  const levels = async (provider: string, model: string) =>
    (await app.llm.resolveModelInfo(provider, model)).reasoning?.efforts.map(item => item.id)
  for (const [model, advertised] of Object.entries(efforts)) {
    for (const provider of ['zhengshuyun', 'zhengshuyun-responses', 'zhengshuyun-messages', 'zhengshuyun-gemini']) {
      expect(await levels(provider, model)).toEqual(advertised)
    }
  }
  await modelFinish(app.llm, 'claude-opus-5-6', 'zhengshuyun-messages')
  await modelFinish(app.llm, 'claude-opus-4-5', 'zhengshuyun-messages')
  await modelFinish(app.llm, 'claude-opus-5-6', 'zhengshuyun-responses')
  expect(requests).toMatchObject([
    { max_tokens: 65536, thinking: { type: 'adaptive' }, output_config: { effort: 'high' } },
    { max_tokens: 65536, thinking: { type: 'adaptive' }, output_config: { effort: 'high' } },
    { max_output_tokens: 65536, reasoning: { effort: 'high' } },
  ])
  for (const request of requests) expect(request).not.toHaveProperty('thinking.budget_tokens')
  const max = await app.llm.prepareCall({
    provider: 'zhengshuyun-gemini', model: 'gemini-3-flash', reasoningEffort: brandString<ReasoningEffortId>('max'),
  })
  const result = []
  for await (const chunk of max.stream({ ...max.config, messages: [] })) result.push(chunk)
  const finish = result.at(-1)
  assert(finish?.type === 'finish' && finish.reason.kind === 'error')
  expect(finish.reason.failure.message).toContain('max')
  expect(requests).toHaveLength(3)
})

it('lists only safe model Key metadata across both pages', async () => {
  const app = await boot((url, _signal, _headers, init) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    if (url.pathname === '/v1/models') return catalog()
    assert(typeof init.body === 'string')
    const body: unknown = JSON.parse(init.body)
    assert(body !== null && typeof body === 'object' && 'page' in body)
    const { page } = body
    assert(page !== null && typeof page === 'object' && 'pageSize' in page && 'pageNumber' in page)
    expect(page.pageSize).toBe(100)
    if (url.pathname.endsWith('/assigned-api-keys/page')) {
      return platform({ pageNumber: 1, totalPage: 1, records: [
        { id: 42, name: 'Team', maskedApiKey: 'sk-xxxxxx', ownerName: 'Team owner', enabled: true, expiresAt: '2000-01-01T00:00:00Z', groupMode: 'AUTO' },
      ] })
    }
    expect(url.pathname).toBe('/api/v1/me/api-keys/page')
    return platform({ pageNumber: page.pageNumber, totalPage: 2, records: page.pageNumber === 1 ? [
      { id: 7, name: '整数云客户端', maskedApiKey: 'sk-xxxxxx', enabled: true, groupMode: 'AUTO' },
      { id: 99, name: 'Other service', enabled: true, groupMode: 'NONE' },
    ] : [
      { id: 11, name: 'Personal', maskedApiKey: 'sk-xxxxxx', plaintextApiKey: 'sk-owned', enabled: false, groupMode: 'CUSTOM' },
    ] })
  })
  const result: unknown = await (await app.request('?keys')).json()
  assert(result !== null && typeof result === 'object' && 'activeKey' in result && 'keys' in result && 'keyOptionsStatus' in result)
  const { activeKey, keys, keyOptionsStatus } = result
  expect({ activeKey, keys, keyOptionsStatus }).toMatchInlineSnapshot(`
    {
      "activeKey": {
        "id": 7,
        "source": "default",
      },
      "keyOptionsStatus": "ready",
      "keys": [
        {
          "id": 7,
          "masked": "sk-xxxxxx",
          "name": "整数云客户端",
          "source": "default",
          "status": "ready",
        },
        {
          "id": 11,
          "masked": "sk-xxxxxx",
          "name": "Personal",
          "source": "owned",
          "status": "disabled",
        },
        {
          "id": 42,
          "masked": "sk-xxxxxx",
          "name": "Team",
          "ownerName": "Team owner",
          "source": "assigned",
          "status": "expired",
        },
      ],
    }
  `)
})

it('uses the selected Key and catalog after restart, and preserves them when a candidate has no models', async () => {
  const calls: string[] = []
  const app = await boot((url, _signal, headers) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    if (url.pathname.endsWith('/api-keys/reveal/11')) return platform({ id: 11, plaintextApiKey: 'sk-owned' })
    if (url.pathname.endsWith('/api-keys/reveal/12')) return platform({ id: 12, plaintextApiKey: 'sk-empty' })
    if (url.pathname.endsWith('/api-keys/reveal/13')) {
      return Response.json({ code: 'COMMON_ERROR', message: '密钥 sk-test 已删除' })
    }
    if (url.pathname.endsWith('/api-keys/reveal/14')) return platform({ id: 14, plaintextApiKey: 'sk-disabled' })
    const authorization = headers.get('authorization')
    if (url.pathname === '/v1/models') {
      if (authorization === 'Bearer sk-empty') return Response.json({ data: [] })
      if (authorization === 'Bearer sk-disabled') {
        return Response.json({ error: { message: 'API Key 已停用' } }, { status: 401 })
      }
      if (authorization === 'Bearer sk-owned') return Response.json({ data: [
        { ...chatModel, id: 'owned-model' },
      ] })
      expect(authorization).toBe('Bearer sk-desktop')
      return catalog()
    }
    expect(url.pathname).toBe('/v1/chat/completions')
    calls.push(authorization ?? '')
    return Response.json({ error: { message: '请求结束' } }, { status: 400 })
  })
  await app.request('?models')
  expect(await (await app.request('?key', 'POST', { source: 'owned', id: 11 })).json()).toMatchObject({
    activeKey: { source: 'owned', id: 11 }, switchStatus: 'ready',
  })
  expect(await app.credentials.resolve(managedKey)).toBeUndefined()
  expect((await app.llm.listModels('zhengshuyun')).map(model => model.id)).toEqual(['owned-model'])
  expect(await modelFinish(app.llm)).toMatchObject({ reason: { failure: { code: 'UNKNOWN_MODEL' } } })
  await modelFinish(app.llm, 'owned-model')
  expect(await (await app.request('?key', 'POST', { source: 'owned', id: 12 })).json()).toMatchObject({
    activeKey: { source: 'owned', id: 11 }, switchStatus: 'no-models',
  })
  expect(await (await app.request('?key', 'POST', { source: 'owned', id: 13 })).json()).toMatchObject({
    activeKey: { source: 'owned', id: 11 }, switchStatus: 'key', switchMessage: '密钥 [密钥已隐藏] 已删除',
  })
  expect(await (await app.request('?key', 'POST', { source: 'owned', id: 14 })).json()).toMatchObject({
    activeKey: { source: 'owned', id: 11 }, switchStatus: 'key', switchMessage: '401 - API Key 已停用',
  })
  await app.restart()
  expect((await app.llm.listModels('zhengshuyun')).map(model => model.id)).toEqual(['owned-model'])
  await modelFinish(app.llm, 'owned-model')
  expect(await (await app.request('?key', 'POST', { source: 'default' })).json()).toMatchObject({
    activeKey: { source: 'default', id: 7 }, switchStatus: 'ready',
  })
  await modelFinish(app.llm)
  expect(calls).toEqual(['Bearer sk-owned', 'Bearer sk-owned', 'Bearer sk-desktop'])
})

it('persists the same model across routes without picking a different model or replacing a third-party default', async () => {
  const { ctx, start } = await configurationFixture({ hmr: false })
  const model = 'deepseek-flash'
  const reasoningEffort = brandString<ReasoningEffortId>('high')
  await ctx.agentDefaultModel.saveSelection({ provider: 'deepseek-official', model, reasoningEffort })
  const app = await boot((url, _signal, headers) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    if (url.pathname.endsWith('/reveal/11')) return platform({ id: 11, plaintextApiKey: 'sk-responses' })
    if (url.pathname.endsWith('/reveal/12')) return platform({ id: 12, plaintextApiKey: 'sk-other' })
    const key = headers.get('authorization')
    const endpoint = key === 'Bearer sk-responses' ? '/v1/responses' : '/v1/chat/completions'
    return Response.json({ data: [{
      id: key === 'Bearer sk-other' ? 'another-model' : model, supported_endpoints: [endpoint],
      capabilities: { ...textCapabilities, reasoningEfforts: ['high'] },
    }] })
  }, ctx)
  await app.request('?models')
  expect(ctx.agentDefaultModel.currentSelection()).toEqual({ provider: 'zhengshuyun', model, reasoningEffort })
  await app.request('?key', 'POST', { source: 'owned', id: 11 })
  const migrated = { provider: 'zhengshuyun-responses', model, reasoningEffort }
  expect((await start()).agentDefaultModel.currentSelection()).toEqual(migrated)
  expect(await (await app.request('?key', 'POST', { source: 'owned', id: 12 })).json())
    .toMatchObject({ switchStatus: 'ready', modelStatus: 'select-model' })
  expect(ctx.agentDefaultModel.currentSelection()).toEqual(migrated)
  const thirdParty = { provider: 'custom', model }
  await ctx.agentDefaultModel.saveSelection(thirdParty)
  await app.request('?key', 'POST', { source: 'default' })
  expect(ctx.agentDefaultModel.currentSelection()).toEqual(thirdParty)
})

it('requires a retry when a key changes after preparing a request for the same model', async () => {
  const requests: string[] = []
  const app = await boot((url, _signal, headers) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    if (url.pathname.endsWith('/api-keys/reveal/11')) return platform({ id: 11, plaintextApiKey: 'sk-owned' })
    if (url.pathname === '/v1/models') return catalog()
    requests.push(headers.get('authorization') ?? '')
    return Response.json({ error: { message: '请求结束' } }, { status: 400 })
  })
  await app.request('?models')
  const before = await app.llm.prepareCall({ provider: 'zhengshuyun', model: 'deepseek-flash' })
  await app.request('?key', 'POST', { source: 'owned', id: 11 })
  const result = []
  for await (const chunk of before.stream({ ...before.config, messages: [] })) result.push(chunk)
  expect(result.at(-1)).toMatchObject({ reason: { failure: { code: 'AUTH', message: '整数云 API Key 已切换或不可用，请重试或在设置的账号页重试连接' } } })
  await modelFinish(app.llm)
  expect(requests).toEqual(['Bearer sk-owned'])
})

it('keeps protocol groups in picker order when a refresh adds earlier protocols', async () => {
  let endpoints = ['/v1/messages', '/v1beta/models/{model}:streamGenerateContent']
  const app = await boot((url) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    return Response.json({ data: [{ ...chatModel, supported_endpoints: endpoints }] })
  })
  const names = () => app.llm.listProviders().map(provider => provider.name)
  await app.request('?models')
  expect(names()).toEqual(['整数云「Anthropic 协议」', '整数云「Gemini 协议」'])
  endpoints = [...endpoints, '/v1/responses', '/v1/chat/completions']
  await app.request('?retry', 'POST')
  expect(names()).toEqual(['整数云「Chat 协议」', '整数云「Responses 协议」', '整数云「Anthropic 协议」', '整数云「Gemini 协议」'])
})

it('only announces the existing model group whose catalog changed', async () => {
  let name = 'Before'
  const app = await boot((url) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    return Response.json({ data: [
      chatModel,
      { id: 'response', display_name: name, capabilities: textCapabilities, supported_endpoints: ['/v1/responses'] },
    ] })
  })
  await app.request('?models')
  const changed: string[] = []
  app.ctx.on('llm/adapters-updated', () => { changed.push('adapters') })
  app.ctx.on('llm/models-updated', (provider) => { changed.push(provider) })
  name = 'After'
  await app.request('?retry', 'POST')
  await app.request('?retry', 'POST')
  expect((await app.llm.listModels('zhengshuyun-responses')).map(model => model.name)).toEqual(['After'])
  expect(changed).toEqual(['zhengshuyun-responses'])
})

it('checks assignment before every model call and blocks a still-valid Key after the owner unassigns it', async () => {
  let assigned = true
  let unavailable = false
  let name = 'deepseek-flash'
  const calls: string[] = []
  const unassigned = () => Response.json({ code: 'COMMON_ERROR', message: '密钥不存在或已解除分配' })
  const app = await boot((url, _signal, headers) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    if (url.pathname.endsWith('/assigned-api-keys/reveal/42')) {
      if (unavailable) return Response.json({ code: 'INTERNAL_ERROR', message: '服务异常' })
      return assigned ? platform({ id: 42, plaintextApiKey: 'sk-team' }) : unassigned()
    }
    if (url.pathname === '/v1/models') return catalog()
    if (url.pathname.endsWith('/assigned-api-keys/models/list/42')) {
      expect(headers.get('authorization')).toBe('Bearer access')
      calls.push('check')
      return assigned ? platform([{ name, text: true }]) : unassigned()
    }
    expect(url.pathname).toBe('/v1/chat/completions')
    expect(headers.get('authorization')).toBe('Bearer sk-team')
    calls.push('chat')
    return Response.json({ error: { message: '请求结束' } }, { status: 400 })
  })
  expect(await (await app.request('?key', 'POST', { source: 'assigned', id: 42 })).json()).toMatchObject({
    switchStatus: 'ready',
  })
  unavailable = true
  expect(await (await app.request('?retry', 'POST')).json()).toMatchObject({ modelStatus: 'retry' })
  unavailable = false
  await modelFinish(app.llm)
  name = 'other'
  expect(await modelFinish(app.llm)).toMatchObject({ reason: { failure: { code: 'UNKNOWN_MODEL' } } })
  assigned = false
  expect(await modelFinish(app.llm)).toMatchObject({ reason: { failure: { code: 'AUTH' } } })
  expect(calls).toEqual(['check', 'chat', 'check', 'check'])
  expect(await (await app.request('?retry', 'POST')).json()).toMatchObject({
    activeKey: { source: 'assigned', id: 42 }, modelStatus: 'key',
  })
})

it('discards a Key switch that is validating its candidate when sign-out starts', async () => {
  const validationStarted = Promise.withResolvers<undefined>()
  const validationAborted = Promise.withResolvers<undefined>()
  const release = Promise.withResolvers<Response>()
  const app = await boot((url, signal, headers) => {
    if (url.pathname === '/oidc/token') return token()
    if (url.pathname.endsWith('/provision')) return platform({ status: 'ACTIVE', id: 7, plaintextApiKey: 'sk-desktop' })
    if (url.pathname.endsWith('/api-keys/reveal/11')) return platform({ id: 11, plaintextApiKey: 'sk-owned' })
    expect(url.pathname).toBe('/v1/models')
    if (headers.get('authorization') === 'Bearer sk-owned') {
      signal.addEventListener('abort', () => { validationAborted.resolve(undefined) }, { once: true })
      validationStarted.resolve(undefined)
      return release.promise
    }
    return catalog()
  })
  onTestFinished(() => { release.resolve(catalog()) })
  const selection = app.request('?key', 'POST', { source: 'owned', id: 11 })
  await validationStarted.promise
  const signOut = app.request('?logout', 'POST')
  await validationAborted.promise
  release.resolve(catalog())
  expect(await (await signOut).json()).toMatchObject({ status: 'signed-out', modelStatus: 'idle' })
  expect(await (await selection).json()).toMatchObject({ switchStatus: 'cancelled' })
  expect(await app.credentials.readRecord(grantKey)).toBeUndefined()
  expect(await app.credentials.resolve(managedKey)).toBeUndefined()
  expect(await app.credentials.resolve(credentialRef(managedKey.replace(/_7$/u, '_11')))).toBeUndefined()
  expect(app.connected()).toBe(false)
})
