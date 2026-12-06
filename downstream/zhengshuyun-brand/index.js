/** 通过桌面 Host 的鉴权通道提供整数云登录和钱包。 */
import { createHash, randomUUID } from 'node:crypto'
import { logtoClientId, platformOrigin, readLogtoAccount, refreshLogtoSession, signInWithLogto } from './logto.mjs'
import { defaultModelId, gatewayUserAgent, provisionDesktopKey, readDesktopModels, withGatewayMessages } from './models.mjs'

export const inject = ['connection', 'credentials']
const provider = 'zhengshuyun'

function refreshTokenOf(record) {
  const value = record?.kind === 'grant' ? record.payload?.refreshToken : undefined
  return typeof value === 'string' && /^[A-Za-z0-9._~-]+$/u.test(value) ? value : undefined
}

function grantRecord(refreshToken) {
  return { kind: 'grant', payload: { refreshToken } }
}

/** @param ctx - 提供桌面鉴权路由并管理登录生命周期的插件上下文。 */
export function apply(ctx) {
  ctx.on('webserver/index-inject', table => {
    table.push({ kind: 'global', name: '__DSH_ACCOUNT_FEEDBACK_DISABLED__', value: true })
  })
  if (process.env.ELECTRON_RUN_AS_NODE !== '1' || !process.connected) return
  ctx.on('llm-pi-ai/request-user-agent', gatewayUserAgent)
  const clientId = process.env.DSH_DESKTOP_DEV_APP === '1'
    ? process.env.ZHENGSHUYUN_LOGTO_CLIENT_ID ?? logtoClientId
    : logtoClientId
  if (!clientId) return

  const lifetime = new AbortController()
  const credentials = ctx.credentials
  const credentialKey = `zhengshuyun-brand/logto-${createHash('sha256').update(clientId).digest('hex')}`
  const baseURL = `${platformOrigin()}/v1`
  const credentialPrefix = `DSH_ZHENGSHUYUN_${createHash('sha256').update(baseURL).digest('hex').toUpperCase()}_`
  const links = {
    usageUrl: 'https://zhengshuyun.com/console/ai',
    topUpUrl: 'https://zhengshuyun.com/console/wallet',
  }
  let session
  let refreshing
  let attempt = null
  let active
  let connectModels
  let disconnectModels

  async function state() {
    const stored = refreshTokenOf(await credentials.readRecord(credentialKey)) !== undefined
    return {
      status: stored ? 'credential-stored' : 'signed-out',
      links,
      attempt: !stored && attempt?.phase === 'succeeded' ? null : attempt,
    }
  }

  async function accessSession(rejected) {
    const stored = refreshTokenOf(await credentials.readRecord(credentialKey))
    if (stored === undefined) return undefined
    if (refreshing !== undefined) return refreshing
    if (session?.refreshToken === stored && session !== rejected && Date.now() < session.expiresAt) return session

    refreshing = (async () => {
      let next
      await credentials.modifyRecord(credentialKey, async record => {
        lifetime.signal.throwIfAborted()
        const refreshToken = refreshTokenOf(record)
        if (refreshToken === undefined) return undefined
        const grant = await refreshLogtoSession(clientId, refreshToken)
        // 在同一把锁内清除失效令牌，避免覆盖另一进程刚保存的新授权。
        if (grant === undefined) return grantRecord(null)
        next = { ...grant, account: session?.refreshToken === refreshToken ? session.account : undefined }
        return grant.refreshToken === refreshToken ? undefined : grantRecord(grant.refreshToken)
      })
      session = next
      return next
    })().finally(() => { refreshing = undefined })
    return refreshing
  }

  function start() {
    if (active !== undefined) return active.ready.then(state)
    const id = randomUUID()
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, lifetime.signal])
    const ready = Promise.withResolvers()
    const exchange = Promise.withResolvers()
    attempt = { id, phase: 'initializing' }
    const done = signInWithLogto({
      clientId,
      signal,
      onBrowser(authorizeUrl) {
        attempt = { id, phase: 'waiting-browser', authorizeUrl }
        ready.resolve()
      },
      onExchange() {
        attempt = { id, phase: 'exchanging' }
        exchange.resolve()
      },
      async saveGrant(refreshToken, commitSignal) {
        attempt = { id, phase: 'committing' }
        await credentials.modifyRecord(credentialKey, async () => {
          commitSignal.throwIfAborted()
          return grantRecord(refreshToken)
        })
      },
    }).then(result => {
      if (signal.aborted) return
      session = result
      attempt = { id, phase: 'succeeded' }
      disconnectModels?.()
      connectModels?.()
    }, error => {
      if (signal.aborted) return
      attempt = { id, phase: error instanceof Error && error.name === 'TimeoutError' ? 'expired' : 'failed' }
    }).finally(() => {
      active = undefined
      ready.resolve()
      exchange.resolve()
    })
    active = { id, controller, ready: ready.promise, exchange: exchange.promise, done }
    return ready.promise.then(state)
  }

  async function readWallet(request) {
    const signal = AbortSignal.any([request.signal, lifetime.signal])
    let current = await accessSession()
    if (current === undefined) return { status: 'signed-out' }
    let snapshot = await readLogtoAccount(current, signal)
    if (snapshot.status === 'signed-out') {
      signal.throwIfAborted()
      current = await accessSession(current)
      if (current === undefined) return { status: 'signed-out' }
      snapshot = await readLogtoAccount(current, signal)
    }
    if (session !== current) throw new Error('Integer Cloud login changed while reading the wallet')
    if (snapshot.status === 'signed-out') throw new Error('Integer Cloud rejected the renewed access token')
    current.account = snapshot.account
    return snapshot
  }

  const json = value => Response.json(value, { headers: { 'cache-control': 'no-store' } })
  ctx.inject(['piAiProviders', 'agentDefaultModel'], modelContext => {
    const controller = new AbortController()
    const signal = AbortSignal.any([lifetime.signal, controller.signal])
    let registration
    let registeredModels
    let credentialRef
    let pending = Promise.resolve()
    let lastDiagnostic

    modelContext.on('llm/stream', (options, next) => options.provider === provider
      ? withGatewayMessages(next()) : next())

    function withdraw() {
      registration?.()
      registration = undefined
      registeredModels = undefined
    }

    async function disconnect() {
      withdraw()
      const ref = credentialRef
      credentialRef = undefined
      if (ref !== undefined) await credentials.unset(ref)
    }

    function report(diagnostic) {
      if (lastDiagnostic !== diagnostic) modelContext.logger.warn(diagnostic)
      lastDiagnostic = diagnostic
    }

    function enqueue(action) {
      pending = pending.then(action).catch(error => {
        if (!signal.aborted) report(`整数云模型同步失败：${error instanceof Error ? error.message : '未知错误'}`)
      })
      return pending
    }

    disconnectModels = () => {
      withdraw()
      return enqueue(disconnect)
    }
    async function refreshCatalog() {
      signal.throwIfAborted()
      const ref = credentialRef
      const current = session
      if (ref === undefined || current === undefined) return
      const credential = await credentials.resolve(ref)
      if (credential === undefined) return
      const models = await readDesktopModels(credential.value, baseURL, signal)
      signal.throwIfAborted()
      if (session !== current) return
      if (models.length === 0) {
        withdraw()
        report('当前整数云账号没有可用的工具调用模型')
        return
      }

      lastDiagnostic = undefined
      const fingerprint = JSON.stringify(models)
      if (registeredModels === fingerprint) return
      const profile = { displayName: '整数云', api: 'openai-completions', baseURL, apiKeyEnv: ref, models, reasoning: 'highest' }
      if (registration === undefined) registration = modelContext.piAiProviders.register(provider, profile)
      else registration.replace(profile)
      registeredModels = fingerprint
      const selected = modelContext.agentDefaultModel.currentSelection()
      if ((selected.provider === 'deepseek-official' || selected.provider === 'deepseek-account') && selected.model === defaultModelId) {
        const preferred = models.find(model => model.id === defaultModelId) ?? models[0]
        await modelContext.agentDefaultModel.saveSelection({ provider, model: preferred.id })
      }
      modelContext.emit('llm/models-updated', provider)
    }

    async function syncModels() {
      signal.throwIfAborted()
      if (credentialRef !== undefined) return refreshCatalog()
      let current = await accessSession()
      if (current === undefined) return disconnect()
      let result = await provisionDesktopKey(current.token, signal)
      if (result.status === 'signed-out') {
        current = await accessSession(current)
        if (current === undefined) return disconnect()
        result = await provisionDesktopKey(current.token, signal)
      }
      signal.throwIfAborted()
      if (session !== current) return
      if (result.status !== 'ready') {
        report(result.message ?? '整数云客户端密钥领取未完成')
        return
      }

      const nextRef = `${credentialPrefix}${result.id}`
      if ((await credentials.resolve(nextRef))?.value !== result.key) await credentials.set(nextRef, result.key)
      credentialRef = nextRef
      signal.throwIfAborted()
      if (session !== current) return disconnect()
      await refreshCatalog()
    }
    connectModels = () => enqueue(syncModels)
    modelContext.effect(() => {
      const timer = setInterval(connectModels, 10 * 60_000)
      void connectModels()
      return async () => {
        clearInterval(timer)
        controller.abort()
        connectModels = undefined
        disconnectModels = undefined
        await pending
        withdraw()
      }
    })
  })
  ctx.on('credentials/record-updated', async key => {
    if (key !== credentialKey || refreshTokenOf(await credentials.readRecord(credentialKey)) !== undefined) return
    session = undefined
    await disconnectModels?.()
  })
  ctx.effect(() => async () => {
    lifetime.abort()
    await Promise.allSettled([active?.done, refreshing])
  })
  ctx.connection.fetch.register({
    path: '/api/zhengshuyun/account',
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    async fetch(request) {
      if (lifetime.signal.aborted) return new Response(null, { status: 503 })
      const params = new URL(request.url).searchParams
      if (request.method === 'POST') {
        const cancel = params.get('cancel')
        if (cancel === null) return json(await start())
        const current = active
        if (current?.id !== cancel) return json(await state())
        if (attempt.phase !== 'committing') {
          attempt = { id: current.id, phase: 'cancelled' }
          current.controller.abort()
        }
        await current.done
        return json(await state())
      }
      if (params.has('wallet')) return json(await readWallet(request))
      const wait = params.get('wait')
      if (wait === null) return json(await state())
      const current = active
      if (current?.id === wait) {
        await (params.has('exchange') ? current.exchange : current.done)
        return json(await state())
      }
      const view = await state()
      return view.attempt?.id === wait ? json(view) : new Response(null, { status: 409 })
    },
  })
}
