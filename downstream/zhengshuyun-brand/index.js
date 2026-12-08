/** 通过桌面 Host 的鉴权通道提供整数云登录和钱包。 */
import { createHash, randomUUID } from 'node:crypto'
import { registerDesktopUpdateCheck } from './desktop-updates.mjs'
import { logtoClientId, platformOrigin, readLogtoAccount, readLogtoProfile, refreshLogtoSession, signInWithLogto } from './logto.mjs'
import {
  checkAssignedKey, defaultModelId, DesktopKeyRejected, DesktopModelRequestError, isDesktopProvider, isKeyChoice,
  provisionDesktopKey, readDesktopModels, readKeyOptions, rejectGatewayRedirects, retiredManualProvider, revealSelectedKey, withGatewayMessages,
} from './models.mjs'

export const inject = ['connection', 'credentials']
const connectMessage = '请先登录整数云。'
const unavailableModelMessage = '当前 API Key 无法使用此模型，请重新选择模型'
const defaultProviders = new Set(['deepseek-official', 'deepseek-account'])
const reasoningPriority = ['high', 'xhigh', 'max', 'medium', 'low', 'minimal']

function refreshTokenOf(record) {
  const value = record?.kind === 'grant' ? record.payload?.refreshToken : undefined
  return typeof value === 'string' && /^[A-Za-z0-9._~-]+$/u.test(value) ? value : undefined
}

function keyIdOf(record, field = 'managedKeyId') {
  const id = record?.kind === 'grant' ? record.payload?.[field] : undefined
  return Number.isSafeInteger(id) && id > 0 ? id : undefined
}

function keyChoiceOf(record) {
  const choice = record?.kind === 'grant' ? record.payload?.keyChoice : undefined
  return isKeyChoice(choice) ? { source: choice.source, id: choice.id } : undefined
}

function keyPreferences(record) {
  return { managedKeyId: keyIdOf(record), keyChoice: keyChoiceOf(record), retiredKeyId: keyIdOf(record, 'retiredKeyId') }
}

function grantRecord(refreshToken, preferences = {}) {
  const fields = Object.entries({ refreshToken, ...preferences })
  return { kind: 'grant', payload: Object.fromEntries(fields.filter(([, value]) => value !== undefined)) }
}

function sameChoice(a, b) {
  return a?.source === b?.source && a?.id === b?.id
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
    return {
      ...config,
      transcriptView: config?.transcriptView ?? 'standard',
      collapseTiming: config?.collapseTiming ?? 'next-input',
    }
  })
  ctx.provide('zhengshuyunChatDefaults', true)
  const isDesktopHost = process.env.ELECTRON_RUN_AS_NODE === '1' && process.connected
  // 打包版的桌面外壳通过 DSH_CLIENT_VERSION 将安装版本传给 Host。
  const desktopVersion = isDesktopHost && process.env.DSH_ZHENGSHUYUN_PACKAGED === '1'
    ? process.env.DSH_CLIENT_VERSION
    : undefined
  const canCheckDesktopUpdate = desktopVersion !== undefined && registerDesktopUpdateCheck(ctx, desktopVersion)
  ctx.on('webserver/index-inject', table => {
    table.push({ kind: 'global', name: '__DSH_ACCOUNT_FEEDBACK_DISABLED__', value: true })
    table.push({ kind: 'global', name: '__DSH_SIDEBAR_PLUGIN_SHORTCUTS_DISABLED__', value: true })
    if (desktopVersion !== undefined) {
      table.push({ kind: 'global', name: '__ZHENGSHUYUN_DESKTOP_VERSION__', value: desktopVersion })
    }
    if (canCheckDesktopUpdate) {
      table.push({ kind: 'global', name: '__ZHENGSHUYUN_DESKTOP_UPDATE_CHECK__', value: true })
    }
  })
  if (!isDesktopHost) return
  ctx.on('llm-pi-ai/reject-redirects', rejectGatewayRedirects)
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
    const record = await credentials.readRecord(credentialKey)
    const stored = refreshTokenOf(record) !== undefined && !account.signal.aborted
    return {
      status: stored ? 'credential-stored' : 'signed-out',
      ...(stored && session?.account !== undefined ? { account: session.account } : {}),
      links,
      modelStatus,
      ...(stored ? { activeKey: keyChoiceOf(record) ?? { source: 'default', id: keyIdOf(record) } } : {}),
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
        const preferences = keyPreferences(record)
        // 在同一把锁内清除失效令牌，避免覆盖另一进程刚保存的新授权。
        if (grant === undefined) return retainOnFailure ? undefined : grantRecord(null, preferences)
        next = { ...grant, account: session?.refreshToken === refreshToken ? session.account : undefined }
        return grant.refreshToken === refreshToken ? undefined : grantRecord(grant.refreshToken, preferences)
      })
      if (signal.aborted) return undefined
      if (next !== undefined || !retainOnFailure) session = next
      return next
    })().finally(() => { refreshing = undefined })
    return refreshing
  }

  async function withPlatformSession(signal, read) {
    const first = await accessSession(undefined, { retainOnFailure: true })
    signal.throwIfAborted()
    if (first === undefined) return { status: 'signed-out' }
    let result = await read(first.token)
    if (result.status === 'signed-out') {
      signal.throwIfAborted()
      const current = await accessSession(first, { retainOnFailure: true })
      signal.throwIfAborted()
      if (current === undefined) return result
      result = await read(current.token)
    }
    signal.throwIfAborted()
    return result
  }

  async function listKeys(request) {
    const signal = AbortSignal.any([request.signal, lifetime.signal, account.signal])
    try {
      await models?.drain()
      signal.throwIfAborted()
      const result = await withPlatformSession(signal, async token => {
        const pages = await Promise.all(['owned', 'assigned'].map(source => readKeyOptions(source, token, signal)))
        if (pages.some(page => page.status === 'signed-out')) return { status: 'signed-out' }
        if (pages.some(page => page.status === 'retry')) return { status: 'retry' }
        return { status: 'ready', keys: pages.flatMap(page => page.keys) }
      })
      return { ...await state(), keyOptionsStatus: result.status, keys: result.keys }
    } catch (error) {
      if (!signal.aborted) ctx.logger.warn(`整数云密钥列表读取失败：${error instanceof Error ? error.message : '未知错误'}`)
      return { ...await state(), keyOptionsStatus: 'retry' }
    }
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
      const ids = [keyIdOf(stored), keyIdOf(stored, 'retiredKeyId')]
      const refs = new Set([...ids.map(id => id === undefined ? undefined : `${credentialPrefix}${id}`), previous?.keyRef()])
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
    let modelIds = new Map()
    let credentialRef
    let activeChoice
    let pending
    let switching
    let committing
    let keyRejected = false
    let lastDiagnostic

    modelContext.on('llm/stream', (options, next) => {
      if (defaultProviders.has(options.provider)) return promptToConnect(next())
      if (!isDesktopProvider(options.provider)) return next()
      return streamWithActiveKey(options, next, account.signal)
    })

    modelContext.on('agent/request', async (_request, next) => {
      const config = await next()
      if (registeredModels !== undefined && isDesktopProvider(config.provider)
        && !modelIds.get(config.provider)?.has(config.model)) throw new Error(unavailableModelMessage)
      return config
    })

    async function* streamWithActiveKey(options, next, accountSignal) {
      if (committing !== undefined) await Promise.allSettled([committing])
      const signal = AbortSignal.any([accountSignal, controller.signal, lifetime.signal, ...(options.signal ? [options.signal] : [])])
      if (accountSignal.aborted || controller.signal.aborted) return yield* disconnectedStream()
      if (options.signal?.aborted) {
        yield { type: 'finish', reason: { kind: 'aborted', failure: { code: 'ABORTED', message: '请求已取消' } } }
        return
      }
      const record = await credentials.readRecord(credentialKey)
      if (accountSignal.aborted || refreshTokenOf(record) === undefined) return yield* disconnectedStream()
      const choice = activeChoice
      const fingerprint = registeredModels
      let assignedStatus
      if (!keyRejected && choice?.source === 'assigned') {
        try {
          const result = await withPlatformSession(signal, token => checkAssignedKey(choice.id, token, signal))
          assignedStatus = result.status
        } catch (error) {
          if (!signal.aborted) report(`整数云分配密钥授权检查失败：${error instanceof Error ? error.message : '未知错误'}`)
          assignedStatus = 'retry'
        }
      }
      if (accountSignal.aborted || controller.signal.aborted) return yield* disconnectedStream()
      if (options.signal?.aborted) {
        yield { type: 'finish', reason: { kind: 'aborted', failure: { code: 'ABORTED', message: '请求已取消' } } }
        return
      }
      if (committing !== undefined || registeredModels !== fingerprint) {
        yield { type: 'finish', reason: { kind: 'error', failure: { code: 'AUTH', message: '整数云 API Key 已切换，请重试' } } }
        return
      }
      if (keyRejected || (assignedStatus !== undefined && assignedStatus !== 'ready')) {
        modelStatus = assignedStatus === 'retry' ? 'retry' : 'key'
        const message = assignedStatus === 'retry'
          ? '暂时无法验证分配给你的 API Key，请重试或切换 Key'
          : '当前整数云 API Key 不可用，请在设置的账号页切换 Key'
        yield { type: 'finish', reason: { kind: 'error', failure: { code: 'AUTH', message } } }
        return
      }
      if (!modelIds.get(options.provider)?.has(options.model)) {
        if (fingerprint === undefined) return yield* disconnectedStream()
        yield { type: 'finish', reason: { kind: 'error', failure: { code: 'UNKNOWN_MODEL', message: unavailableModelMessage } } }
        return
      }
      yield* withGatewayMessages(next(), issue => {
        if (signal.aborted || registeredModels !== fingerprint) return
        if (issue === 'key') {
          keyRejected = true
          withdraw()
        }
        modelStatus = issue
      })
    }

    function withdraw() {
      for (const dispose of registrations.values()) dispose()
      registrations.clear()
      modelIds.clear()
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
          const profile = { ...route, apiKeyEnv: ref, reasoningPriority }
          next.set(provider, modelContext.piAiProviders.register(provider, profile))
        }
      } catch (error) {
        for (const dispose of next.values()) dispose()
        throw error
      }
      const previous = registrations
      registrations = next
      modelIds = new Map(catalog.map(route => [route.provider, new Set(route.models.map(model => model.id))]))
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
      if (changed || (modelStatus !== 'balance' && modelStatus !== 'quota')) modelStatus = 'ready'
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

    async function clearRetiredKey(record, signal) {
      const retiredKeyId = keyIdOf(record, 'retiredKeyId')
      if (retiredKeyId === undefined) return
      const managedKeyId = keyIdOf(record)
      signal.throwIfAborted()
      if (retiredKeyId !== managedKeyId) await credentials.unset(`${credentialPrefix}${retiredKeyId}`)
      await forgetRetiredKey(managedKeyId, retiredKeyId)
    }

    function forgetRetiredKey(managedKeyId, retiredKeyId) {
      return credentials.modifyRecord(credentialKey, async value => {
        if (keyIdOf(value) !== managedKeyId || keyIdOf(value, 'retiredKeyId') !== retiredKeyId) return undefined
        return grantRecord(refreshTokenOf(value) ?? null, { ...keyPreferences(value), retiredKeyId: undefined })
      })
    }

    async function saveCatalog(result, choice, catalog, signal) {
      const nextRef = `${credentialPrefix}${result.id}`
      const previousKey = (await credentials.resolve(nextRef))?.value
      let previous
      const record = await credentials.modifyRecord(credentialKey, async value => {
        signal.throwIfAborted()
        if (refreshTokenOf(value) !== session?.refreshToken || session === undefined) return undefined
        previous = keyPreferences(value)
        if (previous.managedKeyId === result.id && sameChoice(previous.keyChoice, choice)) return undefined
        // 写凭据前记录两把 Key，异常退出后仍可清理旧凭据。
        const retiredKeyId = previous.managedKeyId === result.id ? undefined : previous.managedKeyId
        return grantRecord(session.refreshToken, { managedKeyId: result.id, keyChoice: choice, retiredKeyId })
      })
      if (previous === undefined) throw new Error('登录状态已变更，请重试')

      let wroteKey = false
      let removedKey
      let changed
      try {
        signal.throwIfAborted()
        if (previousKey !== result.key) {
          await credentials.set(nextRef, result.key)
          wroteKey = true
        }
        const retiredKeyId = keyIdOf(record, 'retiredKeyId')
        if (retiredKeyId !== undefined) {
          const ref = `${credentialPrefix}${retiredKeyId}`
          const credential = await credentials.resolve(ref)
          await credentials.unset(ref)
          removedKey = credential === undefined ? undefined : { ref, value: credential.value }
        }
        signal.throwIfAborted()
        changed = replaceCatalog(catalog, nextRef)
      } catch (error) {
        const restored = await Promise.allSettled([
          wroteKey ? previousKey === undefined ? credentials.unset(nextRef) : credentials.set(nextRef, previousKey) : undefined,
          removedKey === undefined ? undefined : credentials.set(removedKey.ref, removedKey.value),
        ])
        const failures = restored.flatMap(item => item.status === 'rejected' ? [item.reason] : [])
        if (failures.length !== 0) {
          withdraw()
          throw new AggregateError([error, ...failures], '整数云模型同步失败，且无法恢复本地密钥')
        }
        try {
          await credentials.modifyRecord(credentialKey, async value => {
            if (keyIdOf(value) !== result.id || !sameChoice(keyChoiceOf(value), choice)) return undefined
            return grantRecord(refreshTokenOf(value) ?? null, previous)
          })
        } catch (restoreError) {
          withdraw()
          throw new AggregateError([error, restoreError], '整数云模型同步失败，且无法恢复原选择')
        }
        throw error
      }
      credentialRef = nextRef
      activeChoice = choice
      keyRejected = false
      if (keyIdOf(record, 'retiredKeyId') !== undefined && !signal.aborted) {
        try { await forgetRetiredKey(result.id, keyIdOf(record, 'retiredKeyId')) }
        catch (_cleanupError) { report('整数云旧密钥清理记录未更新，将在下次同步时重试') }
      }
      await finishCatalog(catalog, changed, signal)
    }

    async function activateCatalog(result, choice, catalog, signal) {
      committing = saveCatalog(result, choice, catalog, signal)
      try { await committing }
      finally { committing = undefined }
    }

    function loadKey(choice, signal) {
      return withPlatformSession(signal, token => choice === undefined
        ? provisionDesktopKey(token, signal)
        : revealSelectedKey(choice, token, signal))
    }

    async function syncModels(signal, refreshKey) {
      const record = await credentials.readRecord(credentialKey)
      signal.throwIfAborted()
      if (refreshTokenOf(record) === undefined) return
      await clearRetiredKey(record, signal)
      const choice = keyChoiceOf(record)
      if (!refreshKey && !keyRejected && credentialRef !== undefined
        && sameChoice(choice, activeChoice) && choice?.source !== 'assigned') {
        const credential = await credentials.resolve(credentialRef)
        signal.throwIfAborted()
        if (credential !== undefined) {
          try {
            const catalog = await readDesktopModels(credential.value, baseURL, signal)
            signal.throwIfAborted()
            const changed = replaceCatalog(catalog, credentialRef)
            await finishCatalog(catalog, changed, signal)
            return
          } catch (error) {
            if (!(error instanceof DesktopKeyRejected)) throw error
            if (choice !== undefined) keyRejected = true
          }
        }
      }

      const result = await loadKey(choice, signal)
      if (result.status !== 'ready') {
        if (choice !== undefined && result.status === 'key') keyRejected = true
        modelStatus = keyRejected || result.status === 'key' ? 'key' : 'retry'
        report(result.message ?? '整数云客户端密钥获取未完成')
        return
      }
      const catalog = await readDesktopModels(result.key, baseURL, signal).catch(error => {
        if (choice !== undefined && error instanceof DesktopKeyRejected) keyRejected = true
        throw error
      })
      await activateCatalog(result, choice, catalog, signal)
    }

    function connect(refreshKey = false) {
      if (switching !== undefined) return switching
      if (pending !== undefined) return pending
      const signal = AbortSignal.any([lifetime.signal, controller.signal, account.signal])
      if (signal.aborted) return Promise.resolve()
      if (refreshKey || registrations.size === 0) modelStatus = 'connecting'
      pending = syncModels(signal, refreshKey).catch(error => {
        if (signal.aborted) return
        modelStatus = keyRejected || error instanceof DesktopKeyRejected ? 'key' : 'retry'
        report(`整数云模型同步失败：${error instanceof Error ? error.message : '未知错误'}`)
      }).finally(() => { pending = undefined })
      return pending
    }

    function switchKey(choice, requestSignal) {
      if (switching !== undefined) return Promise.resolve({ switchStatus: 'busy' })
      const signal = AbortSignal.any([requestSignal, lifetime.signal, controller.signal, account.signal])
      switching = (async () => {
        await pending
        signal.throwIfAborted()
        const result = await loadKey(choice, signal)
        if (result.status !== 'ready') return { switchStatus: result.status, switchMessage: result.message }
        const catalog = await readDesktopModels(result.key, baseURL, signal)
        signal.throwIfAborted()
        if (catalog.length === 0) return { switchStatus: 'no-models' }
        await clearRetiredKey(await credentials.readRecord(credentialKey), signal)
        await activateCatalog(result, choice, catalog, signal)
        return { switchStatus: 'ready' }
      })().catch(error => {
        if (signal.aborted) return { switchStatus: 'cancelled' }
        report(`整数云切换密钥失败：${error instanceof Error ? error.message : '未知错误'}`)
        if (error instanceof DesktopModelRequestError) {
          return { switchStatus: error instanceof DesktopKeyRejected ? 'key' : 'retry', switchMessage: error.message }
        }
        return { switchStatus: error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'retry' }
      }).finally(() => { switching = undefined })
      return switching
    }
    modelContext.effect(() => {
      const controls = {
        connect, switchKey, withdraw, drain: () => switching ?? pending, keyRef: () => credentialRef,
        forgetKey() {
          credentialRef = undefined
          activeChoice = undefined
          keyRejected = false
        },
      }
      models = controls
      const timer = setInterval(() => { void connect() }, 10 * 60_000)
      void connect()
      return async () => {
        clearInterval(timer)
        controller.abort()
        if (models === controls) models = undefined
        await controls.drain()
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
        if (params.has('key')) {
          let choice
          try { choice = await request.json() }
          catch (_invalidJson) { return new Response(null, { status: 400 }) }
          if (choice?.source !== 'default' && !isKeyChoice(choice)) return new Response(null, { status: 400 })
          const keyChoice = choice.source === 'default' ? undefined : { source: choice.source, id: choice.id }
          const result = await models?.switchKey(keyChoice, request.signal) ?? { switchStatus: 'retry' }
          return json({ ...await state(), ...result })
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
      if (params.has('keys')) return json(await listKeys(request))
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
