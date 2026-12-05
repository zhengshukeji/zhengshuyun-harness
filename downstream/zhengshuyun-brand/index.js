/** 通过桌面 Host 的鉴权通道提供整数云登录和钱包。 */
import { createHash, randomUUID } from 'node:crypto'
import { logtoClientId, readLogtoAccount, refreshLogtoSession, signInWithLogto } from './logto.mjs'

export const inject = ['connection', 'credentials']

function refreshTokenOf(record) {
  const value = record?.kind === 'grant' ? record.payload?.refreshToken : undefined
  return typeof value === 'string' && /^[A-Za-z0-9._~-]+$/u.test(value) ? value : undefined
}

function grantRecord(refreshToken) {
  return { kind: 'grant', payload: { refreshToken } }
}

/** @param ctx - 提供桌面鉴权路由并管理登录生命周期的插件上下文。 */
export function apply(ctx) {
  if (process.env.DSH_DESKTOP_DEV_APP !== '1') return
  const clientId = process.env.ZHENGSHUYUN_LOGTO_CLIENT_ID ?? logtoClientId
  if (!clientId) return

  const lifetime = new AbortController()
  const credentials = ctx.credentials
  const credentialKey = `zhengshuyun-brand/logto-${createHash('sha256').update(clientId).digest('hex')}`
  const links = {
    usageUrl: 'https://zhengshuyun.com/console/ai',
    topUpUrl: 'https://zhengshuyun.com/console/wallet',
  }
  let session
  let refreshing
  let attempt = null
  let active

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
    if (active !== undefined) return attempt.phase === 'initializing' ? active.ready : state()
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
        ready.resolve(state())
      },
      onExchange() {
        attempt = { id, phase: 'exchanging' }
        exchange.resolve(state())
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
    }, error => {
      if (signal.aborted) return
      attempt = { id, phase: error instanceof Error && error.name === 'TimeoutError' ? 'expired' : 'failed' }
    }).then(async () => {
      const view = await state()
      active = undefined
      ready.resolve(view)
      exchange.resolve(view)
      return view
    })
    active = { id, controller, ready: ready.promise, exchange: exchange.promise, done }
    return ready.promise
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
        return json(await current.done)
      }
      if (params.has('wallet')) return json(await readWallet(request))
      const wait = params.get('wait')
      if (wait === null) return json(await state())
      const current = active
      if (current?.id === wait) return json(await (params.has('exchange') ? current.exchange : current.done))
      const view = await state()
      return view.attempt?.id === wait ? json(view) : new Response(null, { status: 409 })
    },
  })
}
