/** 通过桌面 Host 的鉴权通道提供整数云登录和钱包。 */
import { createHash, randomUUID } from 'node:crypto'
import { logtoClientId, platformOrigin, readLogtoAccount, readLogtoProfile, refreshLogtoSession, signInWithLogto } from './logto.mjs'
import { defaultModelId, DesktopKeyRejected, gatewayUserAgent, isDesktopProvider, provisionDesktopKey, readDesktopModels, retiredManualProvider, withGatewayMessages } from './models.mjs'

export const inject = ['connection', 'credentials']
const connectMessage = '请先登录整数云。'
const defaultProviders = new Set(['deepseek-official', 'deepseek-account'])

function refreshTokenOf(record) {
  const value = record?.kind === 'grant' ? record.payload?.refreshToken : undefined
  return typeof value === 'string' && /^[A-Za-z0-9._~-]+$/u.test(value) ? value : undefined
}

function managedKeyIdOf(record) {
  const id = record?.kind === 'grant' ? record.payload?.managedKeyId : undefined
  return Number.isSafeInteger(id) && id > 0 ? id : undefined
}

function grantRecord(refreshToken, managedKeyId) {
  return { kind: 'grant', payload: { refreshToken, ...(managedKeyId === undefined ? {} : { managedKeyId }) } }
}

async function* promptToConnect(stream) {
  for await (const chunk of stream) {
    if (chunk.type === 'finish' && chunk.reason.kind === 'error' && chunk.reason.failure.code === 'MISSING_CREDENTIAL') {
      yield { ...chunk, reason: { ...chunk.reason, failure: { ...chunk.reason.failure, message: connectMessage } } }
    } else {
      yield chunk
    }
  }
}

async function* disconnectedStream() {
  yield { type: 'finish', reason: { kind: 'error', failure: { code: 'MISSING_CREDENTIAL', message: connectMessage } } }
}

/** @param ctx - 应用整数云会话默认值并管理桌面登录的插件上下文。 */
export function apply(ctx) {
  ctx.on('internal/config', (fiber, next) => {
    const config = next()
    if (fiber.entry?.options.id !== 'ui-chat') return config
    return { ...config, transcriptView: config?.transcriptView ?? 'detailed' }
  })
  ctx.provide('zhengshuyunChatDefaults', true)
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
    keyUrl: 'https://zhengshuyun.com/console/api-keys',
    usageUrl: 'https://zhengshuyun.com/console/ai',
    topUpUrl: 'https://zhengshuyun.com/console/wallet',
  }
  let session
  let refreshing
  let attempt = null
  let active
  let account = new AbortController()
  let signingOut
  let models
  let modelStatus = 'idle'

  async function state() {
    const stored = refreshTokenOf(await credentials.readRecord(credentialKey)) !== undefined
    return {
      status: stored ? 'credential-stored' : 'signed-out',
      ...(stored && session?.account !== undefined ? { account: session.account } : {}),
      links,
      modelStatus,
      attempt: !stored && attempt?.phase === 'succeeded' ? null : attempt,
    }
  }

  async function accessSession(rejected, { retainOnFailure = false } = {}) {
    const signal = AbortSignal.any([lifetime.signal, account.signal])
    const stored = refreshTokenOf(await credentials.readRecord(credentialKey))
    if (signal.aborted || stored === undefined) return undefined
    if (refreshing !== undefined) return refreshing
    if (session?.refreshToken === stored && session !== rejected && Date.now() < session.expiresAt) return session

    refreshing = (async () => {
      let next
      await credentials.modifyRecord(credentialKey, async record => {
        signal.throwIfAborted()
        const refreshToken = refreshTokenOf(record)
        if (refreshToken === undefined) return undefined
        const grant = await refreshLogtoSession(clientId, refreshToken, signal)
        signal.throwIfAborted()
        const keyId = managedKeyIdOf(record)
        // 在同一把锁内清除失效令牌，避免覆盖另一进程刚保存的新授权。
        if (grant === undefined) return retainOnFailure ? undefined : grantRecord(null, keyId)
        next = { ...grant, account: session?.refreshToken === refreshToken ? session.account : undefined }
        return grant.refreshToken === refreshToken ? undefined : grantRecord(grant.refreshToken, keyId)
      })
      if (signal.aborted) return undefined
      if (next !== undefined || !retainOnFailure) session = next
      return next
    })().finally(() => { refreshing = undefined })
    return refreshing
  }

  function start(reauthenticate) {
    if (active !== undefined) return active.ready.then(state)
    if (account.signal.aborted || lifetime.signal.aborted) return state()
    const id = randomUUID()
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, lifetime.signal, account.signal])
    const ready = Promise.withResolvers()
    const exchange = Promise.withResolvers()
    attempt = { id, phase: 'initializing' }
    const done = signInWithLogto({
      clientId,
      signal,
      reauthenticate,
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
      const connection = models
      void Promise.resolve(connection?.drain()).then(() => {
        if (!signal.aborted) return connection?.connect(true)
      })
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

  function signOut() {
    if (signingOut !== undefined) return signingOut
    const previous = models
    account.abort()
    session = undefined
    attempt = null
    modelStatus = 'idle'
    previous?.withdraw()
    signingOut = (async () => {
      await Promise.allSettled([active?.done, refreshing])
      await previous?.drain()
      const stored = await credentials.readRecord(credentialKey)
      const keyId = managedKeyIdOf(stored)
      const refs = new Set([keyId === undefined ? undefined : `${credentialPrefix}${keyId}`, previous?.keyRef()])
      for (const ref of refs) {
        if (ref !== undefined) await credentials.unset(ref)
      }
      await credentials.deleteRecord(credentialKey)
      previous?.forgetKey()
      account = new AbortController()
    })().finally(() => { signingOut = undefined })
    return signingOut
  }

  async function readWallet(request) {
    const signal = AbortSignal.any([request.signal, lifetime.signal, account.signal])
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
    return { ...snapshot, modelStatus, links }
  }

  async function readProfile(request) {
    const signal = AbortSignal.any([request.signal, lifetime.signal, account.signal])
    let current = await accessSession()
    if (current === undefined || current.account !== undefined) return state()
    let profile = await readLogtoProfile(current, signal)
    if (profile.status === 'signed-out') {
      signal.throwIfAborted()
      current = await accessSession(current)
      if (current === undefined) return state()
      profile = await readLogtoProfile(current, signal)
    }
    signal.throwIfAborted()
    if (session !== current || profile.status !== 'signed-in') throw new Error('Integer Cloud account profile is unavailable')
    current.account = profile.account
    return state()
  }

  const json = value => Response.json(value, { headers: { 'cache-control': 'no-store' } })
  ctx.inject(['piAiProviders', 'agentDefaultModel'], modelContext => {
    const controller = new AbortController()
    let registrations = new Map()
    let registeredModels
    let credentialRef
    let pending
    let lastDiagnostic

    modelContext.on('llm/stream', (options, next) => {
      if (defaultProviders.has(options.provider)) return promptToConnect(next())
      if (!isDesktopProvider(options.provider)) return next()
      const signal = account.signal
      // 已准备的请求也必须在退出后重新检查账户状态。
      if (signal.aborted || !registrations.has(options.provider)) return disconnectedStream()
      const fingerprint = registeredModels
      return withGatewayMessages(next(), issue => {
        if (signal.aborted || controller.signal.aborted || registeredModels !== fingerprint) return
        if (issue === 'key') withdraw()
        modelStatus = issue
      })
    })

    function withdraw() {
      for (const dispose of registrations.values()) dispose()
      registrations.clear()
      registeredModels = undefined
    }

    function report(diagnostic) {
      if (lastDiagnostic !== diagnostic) modelContext.logger.warn(diagnostic)
      lastDiagnostic = diagnostic
    }

    function replaceCatalog(catalog, ref) {
      const fingerprint = JSON.stringify([ref, catalog])
      if (registeredModels === fingerprint) return false
      // 同名的新注册取得优先级，撤销后原注册会恢复。整批注册成功后才释放旧目录。
      const next = new Map()
      try {
        for (const { provider, ...route } of catalog) {
          const profile = { ...route, apiKeyEnv: ref, reasoning: 'highest' }
          next.set(provider, modelContext.piAiProviders.register(provider, profile))
        }
      } catch (error) {
        for (const dispose of next.values()) dispose()
        throw error
      }
      const previous = registrations
      registrations = next
      registeredModels = fingerprint
      for (const dispose of previous.values()) dispose()
      return true
    }

    async function finishCatalog(catalog, changed, signal) {
      if (catalog.length === 0) {
        modelStatus = 'no-models'
        report('当前整数云账号没有可用的工具调用模型')
        return
      }

      lastDiagnostic = undefined
      if (modelStatus !== 'balance' && modelStatus !== 'quota') modelStatus = 'ready'
      if (!changed) return
      const selected = modelContext.agentDefaultModel.currentSelection()
      if (selected.provider === retiredManualProvider || (defaultProviders.has(selected.provider) && selected.model === defaultModelId)) {
        const preferred = catalog[0]
        const model = preferred.models.find(model => model.id === selected.model) ?? preferred.models[0]
        try { await modelContext.agentDefaultModel.saveSelection({ provider: preferred.provider, model: model.id }) }
        catch (error) { report(`整数云默认模型保存失败：${error instanceof Error ? error.message : '未知错误'}`) }
      }
      if (!signal.aborted) {
        for (const { provider } of catalog) modelContext.emit('llm/models-updated', provider)
      }
    }

    async function syncModels(signal, reprovision) {
      signal.throwIfAborted()
      if (!reprovision && credentialRef !== undefined) {
        const ref = credentialRef
        const credential = await credentials.resolve(ref)
        signal.throwIfAborted()
        if (credential !== undefined) {
          try {
            const catalog = await readDesktopModels(credential.value, baseURL, signal)
            signal.throwIfAborted()
            const changed = replaceCatalog(catalog, ref)
            await finishCatalog(catalog, changed, signal)
            return
          } catch (error) {
            if (!(error instanceof DesktopKeyRejected)) throw error
          }
        }
      }
      let current = await accessSession(undefined, { retainOnFailure: true })
      if (current === undefined) {
        modelStatus = registrations.size === 0 ? 'idle' : 'retry'
        return
      }
      let result = await provisionDesktopKey(current.token, signal)
      if (result.status === 'signed-out') {
        current = await accessSession(current, { retainOnFailure: true })
        if (current === undefined) {
          modelStatus = 'retry'
          return
        }
        result = await provisionDesktopKey(current.token, signal)
      }
      signal.throwIfAborted()
      if (result.status !== 'ready') {
        modelStatus = result.status === 'key' ? 'key' : 'retry'
        report(result.message ?? '整数云客户端密钥领取未完成')
        return
      }

      const catalog = await readDesktopModels(result.key, baseURL, signal)
      const nextRef = `${credentialPrefix}${result.id}`
      const previousKey = (await credentials.resolve(nextRef))?.value
      const changedKey = previousKey !== result.key
      let previousId
      let changedOwner = false
      // 先记录 Key 归属，应用中途退出时仍能清理已存的专用 Key。
      const record = await credentials.modifyRecord(credentialKey, async value => {
        signal.throwIfAborted()
        if (refreshTokenOf(value) !== current.refreshToken) return undefined
        previousId = managedKeyIdOf(value)
        if (previousId === result.id) return undefined
        changedOwner = true
        return grantRecord(current.refreshToken, result.id)
      })
      if (refreshTokenOf(record) !== current.refreshToken) {
        signal.throwIfAborted()
        modelStatus = 'retry'
        return
      }
      let wroteKey = false
      let changed
      try {
        signal.throwIfAborted()
        if (changedKey) {
          await credentials.set(nextRef, result.key)
          wroteKey = true
        }
        signal.throwIfAborted()
        changed = replaceCatalog(catalog, nextRef)
      } catch (error) {
        const restored = await Promise.allSettled([
          wroteKey ? previousKey === undefined ? credentials.unset(nextRef) : credentials.set(nextRef, previousKey) : undefined,
          changedOwner ? credentials.modifyRecord(credentialKey, async value => {
            if (refreshTokenOf(value) !== current.refreshToken || managedKeyIdOf(value) !== result.id) return undefined
            return grantRecord(current.refreshToken, previousId)
          }) : undefined,
        ])
        const failures = restored.flatMap(item => item.status === 'rejected' ? [item.reason] : [])
        if (failures.length !== 0) throw new AggregateError([error, ...failures], '整数云模型同步失败，且无法恢复专用 Key 的本地记录')
        throw error
      }
      const oldRef = credentialRef
      credentialRef = nextRef
      await finishCatalog(catalog, changed, signal)
      if (oldRef !== undefined && oldRef !== nextRef) {
        try { await credentials.unset(oldRef) }
        catch (_error) { report('整数云旧的桌面端专用 Key 清理失败') }
      }
    }

    function connect(reprovision = false) {
      if (pending !== undefined) return pending
      const signal = AbortSignal.any([lifetime.signal, controller.signal, account.signal])
      if (signal.aborted) return Promise.resolve()
      if (reprovision || registrations.size === 0) modelStatus = 'connecting'
      pending = syncModels(signal, reprovision).catch(error => {
        if (signal.aborted) return
        modelStatus = error instanceof DesktopKeyRejected ? 'key' : 'retry'
        report(`整数云模型同步失败：${error instanceof Error ? error.message : '未知错误'}`)
      }).finally(() => { pending = undefined })
      return pending
    }
    modelContext.effect(() => {
      const controls = { connect, withdraw, drain: () => pending, keyRef: () => credentialRef, forgetKey: () => { credentialRef = undefined } }
      models = controls
      const timer = setInterval(() => { void connect() }, 10 * 60_000)
      void connect()
      return async () => {
        clearInterval(timer)
        controller.abort()
        if (models === controls) models = undefined
        await pending
        withdraw()
      }
    })
  })
  ctx.on('credentials/record-updated', async key => {
    if (key !== credentialKey || account.signal.aborted) return
    const signal = account.signal
    if (refreshTokenOf(await credentials.readRecord(credentialKey)) !== undefined || signal.aborted) return
    await signOut()
  })
  ctx.effect(() => async () => {
    lifetime.abort()
    await Promise.allSettled([active?.done, refreshing, signingOut])
  })
  ctx.effect(() => ctx.connection.fetch.register({
    path: '/api/zhengshuyun/account',
    methods: ['GET', 'POST'],
    requestBody: 'buffered',
    async fetch(request) {
      if (lifetime.signal.aborted) return new Response(null, { status: 503 })
      const params = new URL(request.url).searchParams
      if (request.method === 'POST') {
        if (params.has('logout') || params.has('switch')) {
          await signOut()
          return json(await (params.has('switch') ? start(true) : state()))
        }
        if (params.has('retry')) {
          await models?.connect(true)
          return json(await state())
        }
        const cancel = params.get('cancel')
        if (cancel === null) {
          if (refreshTokenOf(await credentials.readRecord(credentialKey)) !== undefined) return json(await state())
          return json(await start(false))
        }
        const current = active
        if (current?.id !== cancel || attempt === null) return json(await state())
        if (attempt.phase !== 'committing') {
          attempt = { id: current.id, phase: 'cancelled' }
          current.controller.abort()
        }
        await current.done
        return json(await state())
      }
      if (params.has('wallet')) return json(await readWallet(request))
      if (params.has('profile')) return json(await readProfile(request))
      if (params.has('models')) await models?.drain()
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
  }))
}
