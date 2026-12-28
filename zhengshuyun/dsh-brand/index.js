/** 通过桌面 Host 的鉴权通道提供整数云登录和钱包。 */
import { createHash, randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { LlmError } from '@deepseek-ai/dsh-llm'
import { logtoClientId, marketIndex } from './identity.mjs'
import { registerLan } from './lan.mjs'
import { registerPluginUpdates } from './plugin-updates.mjs'
import { isDevelopmentHost, platformOrigin, readLogtoAccount, readLogtoProfile, refreshLogtoSession, signInWithLogto } from './logto.mjs'
import {
  checkAssignedKey, DesktopKeyRejected, DesktopModelRequestError, formatResponseFailure, isDesktopProvider, isKeyChoice,
  provisionDesktopKey, readDesktopModels, readKeyOptions, rejectGatewayRedirects, retiredProviders, revealSelectedKey, withGatewayMessages,
} from './models.mjs'

export const inject = ['connection', 'credentials']
const connectMessage = '请先登录整数云。'
const unavailableModelMessage = '当前 API Key 无法使用此模型，请重新选择模型'
const marketBundle = '@deepseek-ai/dsh-experimental-plugin-market-bundle'

async function initializeMarket(ctx) {
  const profile = ctx.get('profileContext')
  const manager = ctx.get('pluginManager')
  if (!profile || !manager) return
  // 每个配置只初始化一次，用户以后关闭插件或移除索引都不会被覆盖。
  const marker = join(profile.dir, '.zhengshuyun-market-initialized')
  if (existsSync(marker)) return

  if (!ctx.get('pluginMarket')) {
    const result = await manager.setBundleEnabled(marketBundle, true)
    if (result.application === 'restart-required') return
    if (result.application !== 'applied') {
      throw new Error(result.error?.diagnostic ?? result.error?.code ?? result.application)
    }
  }
  const market = ctx.get('pluginMarket')
  if (!market) throw new Error('自定义插件索引服务未启动')
  const urls = market.listIndexes().map(source => source.url)
  if (!urls.some(url => URL.parse(url)?.href === marketIndex)) {
    await market.setIndexes([...urls, marketIndex])
  }
  await writeFile(marker, '', { flag: 'wx', mode: 0o600 })
}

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

async function* disconnectedStream(message = connectMessage) {
  yield { type: 'finish', reason: { kind: 'error', failure: { code: 'MISSING_CREDENTIAL', message } } }
}

/** @param ctx - 提供桌面鉴权路由并管理登录生命周期的插件上下文。 */
export function apply(ctx) {
  // 等 Host 就绪后再走上游的插件启用流程，避免在启动期间重载配置。
  const ready = ctx.get('appReady')
  if (ready) ctx.effect(() => ready.onReady(() => {
    void initializeMarket(ctx).catch(error => ctx.logger.warn('整数云插件索引初始化失败，下次启动时重试', error))
  }))
  const isDesktopHost = process.env.ELECTRON_RUN_AS_NODE === '1' && process.connected
  ctx.on('webserver/index-inject', table => {
    table.push({ kind: 'global', name: '__DSH_ACCOUNT_FEEDBACK_DISABLED__', value: true })
    if (isDesktopHost) {
      table.push({ kind: 'global', name: '__ZHENGSHUYUN_DESKTOP__', value: {
        version: process.env.DSH_CLIENT_VERSION,
        updates: process.env.DSH_ZHENGSHUYUN_UPDATES === '1',
      } })
    }
  })
  if (!isDesktopHost) return
  ctx.inject(['desktopPeer', 'webServer', 'remoteConnection', 'deviceHub'], registerLan)
  ctx.inject(['pluginManager', 'profileContext'], registerPluginUpdates)
  ctx.on('llm-pi-ai/reject-redirects', rejectGatewayRedirects)
  const clientId = isDevelopmentHost()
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
    // 保存凭据期间既不能取消，也未确认登录成功。等本次写入结束后再向欢迎页返回最终结果。
    if (attempt?.phase === 'committing' && active !== undefined) {
      await active.done
      return state()
    }
    const stored = refreshTokenOf(record) !== undefined && !account.signal.aborted
    return {
      status: stored ? 'credential-stored' : 'signed-out',
      ...(stored && session?.account !== undefined ? { account: session.account } : {}),
      links,
      modelStatus: models?.status() ?? modelStatus,
      ...(stored ? { activeKey: keyChoiceOf(record) ?? { source: 'default', id: keyIdOf(record) } } : {}),
      attempt: !stored && attempt?.phase === 'succeeded' ? null : attempt,
    }
  }

  async function accessSession(rejected) {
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
        if (grant === undefined) {
          modelStatus = 'expired'
          return grantRecord(null, preferences)
        }
        next = { ...grant, account: session?.refreshToken === refreshToken ? session.account : undefined }
        return grant.refreshToken === refreshToken ? undefined : grantRecord(grant.refreshToken, preferences)
      })
      if (signal.aborted) return undefined
      session = next
      return next
    })().finally(() => { refreshing = undefined })
    return refreshing
  }

  async function withPlatformSession(signal, read) {
    const first = await accessSession()
    signal.throwIfAborted()
    if (first === undefined) return { status: 'signed-out' }
    let result = await read(first.token)
    if (result.status === 'signed-out') {
      signal.throwIfAborted()
      const current = await accessSession(first)
      signal.throwIfAborted()
      if (current === undefined) return result
      result = await read(current.token)
    }
    signal.throwIfAborted()
    return result
  }

  async function selectedKey() {
    const record = await credentials.readRecord(credentialKey)
    if (baseURL !== 'https://zhengshuyun.com/v1' || account.signal.aborted || refreshTokenOf(record) === undefined) return
    const id = keyIdOf(record)
    if (id !== undefined) return { id, ref: `${credentialPrefix}${id}`, assigned: keyChoiceOf(record)?.source === 'assigned' }
  }

  // 仅向桌面 Host 插件提供凭据引用。工具发现只读本机记录，调用时再确认分配授权。
  ctx.provide('zhengshuyunGateway', {
    formatResponseFailure,
    async hasKey() {
      return await selectedKey() !== undefined
    },
    async authorize(requestSignal) {
      const signal = AbortSignal.any([lifetime.signal, account.signal, ...(requestSignal ? [requestSignal] : [])])
      await models?.drain()
      signal.throwIfAborted()
      const key = await selectedKey()
      if (!key || modelStatus === 'key') return undefined
      if (key.assigned) {
        const page = await withPlatformSession(signal, token => readKeyOptions('assigned', token, signal))
        if (page.status !== 'ready' || !page.keys.some(item => item.id === key.id && item.status === 'ready')) return undefined
      }
      signal.throwIfAborted()
      return models?.keyRef() === key.ref ? { baseURL, ref: key.ref, signal } : undefined
    },
  })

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

  // 与上游一致，按运行中任务最近一次实际请求的提供商判断。
  function runningAccountTasks() {
    return (ctx.get('agents')?.list() ?? []).filter(agent =>
      agent.status === 'running' && isDesktopProvider(agent.session.requestContext()?.provider))
  }

  ctx.inject(['deepseekAccount', 'agents'], scope => {
    scope.effect(() => scope.deepseekAccount.registerRunningTaskReport(() => runningAccountTasks().length > 0))
  })

  function signOut(expired = false) {
    if (signingOut !== undefined) return signingOut
    const previous = models
    account.abort()
    session = undefined
    attempt = null
    modelStatus = expired ? 'expired' : 'idle'
    previous?.withdraw()
    for (const agent of runningAccountTasks()) {
      agent.cancel({ kind: 'hook', reason: 'zhengshuyun/signed-out' }, { keepInbox: true })
    }
    signingOut = (async () => {
      await Promise.allSettled([active?.done, refreshing])
      await previous?.drain()
      // 先使持久授权失效，保留待清理的密钥编号。清理中断也不能在下次启动时恢复旧登录。
      const stored = await credentials.modifyRecord(credentialKey, async record =>
        refreshTokenOf(record) === undefined ? undefined : grantRecord(null, keyPreferences(record)))
      const ids = [keyIdOf(stored), keyIdOf(stored, 'retiredKeyId')]
      const refs = new Set([...ids.map(id => id === undefined ? undefined : `${credentialPrefix}${id}`), previous?.keyRef()])
      for (const ref of refs) {
        if (ref !== undefined) await credentials.unset(ref)
      }
      await credentials.deleteRecord(credentialKey)
      previous?.forgetKey()
      account = new AbortController()
    })().catch(error => {
      modelStatus = 'cleanup-failed'
      throw error
    }).finally(() => { signingOut = undefined })
    return signingOut
  }

  async function readWallet(request) {
    const signal = AbortSignal.any([request.signal, lifetime.signal, account.signal])
    let current = await accessSession()
    if (current === undefined) return state()
    let snapshot = await readLogtoAccount(current, signal)
    if (snapshot.status === 'signed-out') {
      signal.throwIfAborted()
      current = await accessSession(current)
      if (current === undefined) return state()
      snapshot = await readLogtoAccount(current, signal)
    }
    if (session !== current) throw new Error('Integer Cloud login changed while reading the wallet')
    if (snapshot.status === 'signed-out') throw new Error('Integer Cloud rejected the renewed access token')
    current.account = snapshot.account
    return { ...snapshot, modelStatus: models?.status() ?? modelStatus, links }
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
    const registrations = new Map()
    let registeredModels
    let modelIds = new Map()
    let credentialRef
    let activeChoice
    let pending
    let switching
    let committing
    let keyRejected = false
    let lastDiagnostic
    const preparedCatalogs = new WeakMap()

    modelContext.on('llm/stream', (options, next) => {
      if (retiredProviders.has(options.provider)) return disconnectedStream(modelPrompt())
      if (!isDesktopProvider(options.provider)) return next()
      const snapshot = preparedCatalogs.get(options.signal) ?? registeredModels
      preparedCatalogs.delete(options.signal)
      return streamWithActiveKey(options, next, account.signal, snapshot)
    })

    function modelPrompt() {
      if (modelStatus === 'idle' || modelStatus === 'expired') return connectMessage
      if (modelStatus === 'cleanup-failed') return '本机凭据清理失败，请在设置的账号页重试退出'
      if (modelStatus === 'connecting') return '整数云模型正在同步，请稍后再试'
      if (modelStatus === 'no-models') return '当前 API Key 没有可用的工具调用模型，请更换密钥或重试连接'
      if (modelStatus === 'key' || modelStatus === 'retry') return '请在设置的账号页重试连接或切换 API Key'
      return '原模型已不可用，请重新选择模型'
    }

    modelContext.on('agent/request', async ({ signal }, next) => {
      const config = await next()
      if (retiredProviders.has(config.provider)) throw new LlmError(modelPrompt(), 'UNKNOWN_MODEL')
      if (!isDesktopProvider(config.provider)) return config
      if (committing !== undefined) await Promise.allSettled([committing])
      if (!modelIds.get(config.provider)?.has(config.model)) {
        throw new LlmError(modelIds.size === 0 ? modelPrompt() : unavailableModelMessage, 'UNKNOWN_MODEL')
      }
      preparedCatalogs.set(signal, registeredModels)
      return config
    })

    async function* streamWithActiveKey(options, next, accountSignal, snapshot) {
      // 适配器已在准备请求时冻结凭据引用。等待切换完成后不能拿新密钥的授权放行旧请求。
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
      let assignedStatus
      if (snapshot === registeredModels && !keyRejected && choice?.source === 'assigned') {
        try {
          const result = await withPlatformSession(signal, token => checkAssignedKey(choice.id, options.model, token, signal))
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
      if (committing !== undefined || registeredModels !== snapshot) {
        yield { type: 'finish', reason: { kind: 'error', failure: { code: 'AUTH', message: '整数云 API Key 已切换，请重试' } } }
        return
      }
      if (assignedStatus === 'model' || assignedStatus === 'no-models') {
        modelStatus = assignedStatus === 'model' ? 'retry' : 'no-models'
        yield { type: 'finish', reason: { kind: 'error', failure: { code: 'UNKNOWN_MODEL', message: unavailableModelMessage } } }
        return
      }
      if (assignedStatus === 'signed-out') return yield* disconnectedStream()
      if (keyRejected || (assignedStatus !== undefined && assignedStatus !== 'ready')) {
        modelStatus = assignedStatus === 'retry' ? 'retry' : 'key'
        const message = assignedStatus === 'retry'
          ? '暂时无法验证分配给你的 API Key，请重试或切换 Key'
          : '当前整数云 API Key 不可用，请在设置的账号页切换 Key'
        yield { type: 'finish', reason: { kind: 'error', failure: { code: 'AUTH', message } } }
        return
      }
      if (!modelIds.get(options.provider)?.has(options.model)) {
        if (snapshot === undefined) return yield* disconnectedStream(modelPrompt())
        yield { type: 'finish', reason: { kind: 'error', failure: { code: 'UNKNOWN_MODEL', message: unavailableModelMessage } } }
        return
      }
      yield* withGatewayMessages(next(), issue => {
        if (signal.aborted || registeredModels !== snapshot) return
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

    function applyCatalog(catalog, ref, updates = catalog) {
      // 选择器沿用注册顺序。同名覆盖不会刷新顺序，保留能对齐新目录开头的分组，其余按目录顺序补齐。
      let retained = 0
      for (const [provider, dispose] of registrations) {
        if (provider === catalog[retained]?.provider) {
          retained++
          continue
        }
        dispose()
        registrations.delete(provider)
      }
      for (const entry of catalog) {
        const { provider, ...route } = entry
        const current = registrations.get(provider)
        if (current && !updates.includes(entry)) continue
        const profile = { ...route, apiKeyEnv: ref }
        if (current) current.replace(profile)
        else registrations.set(provider, modelContext.piAiProviders.register(provider, profile))
      }
    }

    function replaceCatalog(catalog, ref, keyChanged = false) {
      const previousCatalog = registeredModels?.catalog ?? []
      const sameRef = registeredModels?.ref === ref
      const updated = catalog.filter(route => registrations.has(route.provider) && !isDeepStrictEqual(route,
        previousCatalog.find(previous => previous.provider === route.provider)))
      const sameGroups = catalog.length === previousCatalog.length
        && catalog.every((route, index) => route.provider === previousCatalog[index].provider)
      if (sameGroups && sameRef && !keyChanged && updated.length === 0) return
      try {
        applyCatalog(catalog, ref, sameRef ? updated : catalog)
      } catch (error) {
        try { applyCatalog(previousCatalog, registeredModels?.ref) }
        catch (restoreError) {
          withdraw()
          throw new AggregateError([error, restoreError], '整数云模型同步失败，且无法恢复原模型目录')
        }
        throw error
      }
      modelIds = new Map(catalog.map(route => [route.provider, new Set(route.models.map(model => model.id))]))
      registeredModels = { ref, catalog }
      // 路由增减由适配器事件通知，只有已有路由的模型变动需要补发通知。
      return updated
    }

    function needsSelection(selected) {
      return retiredProviders.has(selected.provider)
        || (isDesktopProvider(selected.provider) && !modelIds.get(selected.provider)?.has(selected.model))
    }

    async function finishCatalog(catalog, changed, signal) {
      if (catalog.length === 0) {
        modelStatus = 'no-models'
        report('当前整数云账号没有可用的工具调用模型')
        return
      }

      lastDiagnostic = undefined
      if (changed || (modelStatus !== 'balance' && modelStatus !== 'quota')) modelStatus = 'ready'
      const selected = modelContext.agentDefaultModel.currentSelection()
      // 只迁移同名模型。不同模型可能价格不同，缺少同名选项时由用户手选。
      if (needsSelection(selected)) {
        const preferred = catalog.find(route => modelIds.get(route.provider).has(selected.model))
        if (preferred && !signal.aborted) {
          const model = preferred.models.find(item => item.id === selected.model)
          const selection = { provider: preferred.provider, model: selected.model }
          if (selected.reasoningEffort && model.reasoningEfforts?.[selected.reasoningEffort] !== undefined) {
            selection.reasoningEffort = selected.reasoningEffort
          }
          try { await modelContext.agentDefaultModel.saveSelection(selection) }
          catch (error) {
            if (signal.aborted) return
            modelStatus = 'retry'
            report(`整数云默认模型保存失败：${error instanceof Error ? error.message : '未知错误'}`)
          }
        }
      }
      if (changed && !signal.aborted) {
        for (const { provider } of changed) modelContext.emit('llm/models-updated', provider)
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
        changed = replaceCatalog(catalog, nextRef, wroteKey)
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
      if (refreshTokenOf(record) === undefined) {
        if (record?.payload?.refreshToken === null) modelStatus = 'cleanup-failed'
        else if (modelStatus !== 'expired') modelStatus = 'idle'
        return
      }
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
        if (choice !== undefined && result.rejected === true) keyRejected = true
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
      if (refreshKey || (registrations.size === 0 && modelStatus !== 'expired')) modelStatus = 'connecting'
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
        status() {
          if (modelStatus !== 'ready') return modelStatus
          const selected = modelContext.agentDefaultModel.currentSelection()
          if (needsSelection(selected) && ![...modelIds.values()].some(ids => ids.has(selected.model))) return 'select-model'
          return modelStatus
        },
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
    await signOut(true).catch(error => ctx.logger.warn('整数云登录已过期，本机凭据尚未清理完成', error))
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
          try { await signOut() }
          catch (error) {
            ctx.logger.warn('整数云本机凭据未清理完成，请重试退出', error)
            return json({ status: 'signed-out', modelStatus: 'cleanup-failed' })
          }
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
          if (signingOut !== undefined) await signingOut
          const record = await credentials.readRecord(credentialKey)
          if (account.signal.aborted || record?.payload?.refreshToken === null) await signOut()
          else if (refreshTokenOf(record) !== undefined) return json(await state())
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
