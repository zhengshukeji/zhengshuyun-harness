import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { finished } from 'node:stream/promises'
import { appProtocol } from './identity.mjs'

const issuer = 'https://auth.zhengshuyun.com/oidc'
const resource = 'https://zhengshuyun.com'
const brandLogo = readFileSync(new URL('./macos/welcome.svg', import.meta.url)).toString('base64')

/** 安装包即使继承了开发终端变量，也只连接正式服务。 */
export function isDevelopmentHost() {
  return process.env.DSH_ZHENGSHUYUN_PACKAGED !== '1' && process.env.DSH_DESKTOP_DEV_APP === '1'
}

/** IDEA 可以连本机后端，Logto 的令牌受众仍然是整数云。 */
export function platformOrigin() {
  const configured = isDevelopmentHost() ? process.env.ZHENGSHUYUN_API_ORIGIN : undefined
  if (configured === undefined) return resource
  const url = new URL(configured)
  if (url.href === `${resource}/`) return resource
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.href !== `${url.origin}/`) {
    throw new Error('ZHENGSHUYUN_API_ORIGIN must be https://zhengshuyun.com or a loopback HTTP origin')
  }
  return url.origin
}

function tokenGrant(grant, previousRefreshToken) {
  const token = grant?.access_token
  if (typeof token !== 'string' || !/^[A-Za-z0-9._~-]+$/u.test(token)) throw new Error('Logto returned an invalid access token')
  if (!Number.isFinite(grant.expires_in) || grant.expires_in <= 0) throw new Error('Logto returned an invalid access token lifetime')
  const refreshToken = grant.refresh_token ?? previousRefreshToken
  if (typeof refreshToken !== 'string' || !/^[A-Za-z0-9._~-]+$/u.test(refreshToken)) {
    throw new Error('Logto did not issue a usable refresh token')
  }
  return { expiresAt: Date.now() + grant.expires_in * 1000, token, refreshToken }
}

/** 使用已有授权更新访问令牌，Logto 拒绝该授权时返回 undefined。 */
export async function refreshLogtoSession(clientId, refreshToken, signal) {
  const response = await fetch(`${issuer}/token`, {
    method: 'POST', redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    body: new URLSearchParams({ grant_type: 'refresh_token', client_id: clientId, refresh_token: refreshToken, resource }),
  })
  if (response.status === 400 && (await response.json())?.error === 'invalid_grant') return undefined
  if (!response.ok) throw new Error(`Logto refresh request failed (${response.status})`)
  return tokenGrant(await response.json(), refreshToken)
}

// 标题和说明只接收固定文案，回调参数不会写入页面。
function reply(response, status, title, detail) {
  const success = status === 200
  const protocol = process.env.DSH_ZHENGSHUYUN_PACKAGED === '1' ? appProtocol : 'dsh'
  const nonce = success ? randomBytes(16).toString('base64') : undefined
  response.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Connection': 'close',
    'Content-Security-Policy': `default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'${nonce === undefined ? '' : `; script-src 'nonce-${nonce}'`}`,
    'Referrer-Policy': 'no-referrer',
  }).end(`<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}${success ? '-' : ' · '}整数云</title>
<style>
  :root { color-scheme: light dark; }
  body {
    box-sizing: border-box;
    display: grid;
    place-items: center;
    min-height: 100vh;
    min-height: 100svh;
    margin: 0;
    padding: 32px 24px;
    background: light-dark(#fff, #141821);
    color: light-dark(#17213a, #eef2fb);
    font: 16px/1.6 system-ui, sans-serif;
  }
  main { width: min(100%, 420px); text-align: center; }
  .brand {
    display: block;
    width: min(156px, 70%);
    height: auto;
    margin: 0 auto clamp(32px, 7vh, 48px);
  }
  @media (prefers-color-scheme: dark) { .brand { filter: invert(1); } }
  .status { display: grid; justify-items: center; gap: 12px; }
  .icon {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: light-dark(#faeee1, #413227);
    color: light-dark(#8c4f19, #f2bf8d);
    font-size: 18px;
  }
  h1 { margin: 0; font-size: 1.25rem; line-height: 1.4; font-weight: 500; }
  .detail { margin: 12px 0 0; color: light-dark(#505d74, #bfc8d9); font-size: 14px; }
  .action {
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: min(100%, 320px);
    min-height: 48px;
    margin: clamp(28px, 6vh, 52px) auto 0;
    padding: 10px 22px;
    border: 1px solid light-dark(#111, #5b606d);
    border-radius: 12px;
    background: #111;
    color: #fff;
    font-weight: 500;
    text-decoration: none;
  }
  .action:hover { background: #292929; }
  .action:focus-visible { outline: 2px solid light-dark(#111, #eee); outline-offset: 4px; }
</style>
<main>
  <img class="brand" src="data:image/svg+xml;base64,${brandLogo}" alt="整数云" width="653" height="175">
  <div class="status">
    ${success ? '' : '<span class="icon" aria-hidden="true">!</span>'}
    <h1>${title}</h1>
  </div>
  <p class="detail">${detail}</p>
  ${nonce === undefined ? '' : `<a id="open-app" class="action" href="${protocol}://open">打开应用</a>
  <script nonce="${nonce}">window.location.assign(document.getElementById('open-app').href)</script>`}
</main>
</html>`)
}

export async function readPlatform(path, token, signal, payload) {
  const response = await fetch(new URL(path, platformOrigin()), {
    method: 'POST', redirect: 'error', signal,
    headers: { Authorization: `Bearer ${token}`, ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  })
  const body = await response.json().catch(error => {
    if (response.ok) throw error
    return undefined
  })
  const httpStatus = response.status
  if (httpStatus === 401 || body?.code === 'UNAUTHENTICATED') return { httpStatus, expired: true, message: body?.message }
  if (response.ok && body?.code === 'SUCCESS') return { httpStatus, data: body.data }
  return { httpStatus, code: body?.code, message: body?.message }
}

function accountIdentity(data) {
  if (data?.enabled !== true || typeof data.subject !== 'string') return undefined
  const name = [data.nickname, data.subject].find(value => typeof value === 'string' && value.trim())?.trim()
  if (!name) return undefined
  const phone = typeof data.phone === 'string' ? data.phone.replace(/^86(?=\d{11}$)/u, '') : ''
  const avatar = typeof data.avatar === 'string' && data.avatar.trim() ? URL.parse(data.avatar, resource) : null
  return {
    name,
    ...(phone.length >= 7 ? { contact: `${phone.slice(0, 3)}****${phone.slice(-2)}` } : {}),
    ...(avatar?.protocol === 'https:' && !avatar.username && !avatar.password ? { avatarUrl: avatar.href } : {}),
  }
}

/** 读取左下角所需的账号资料，不请求钱包。 */
export async function readLogtoProfile(session, signal) {
  const { data, expired } = await readPlatform('/api/v1/me/detail', session.token, AbortSignal.any([signal, AbortSignal.timeout(15_000)]))
  if (expired) return { status: 'signed-out' }
  const account = accountIdentity(data)
  if (account === undefined) throw new Error('Integer Cloud account profile is unavailable')
  return { status: 'signed-in', account }
}

/** 并行读取本人账号与钱包。余额查询失败时保留已经确认的账号。 */
export async function readLogtoAccount(session, signal) {
  if (Date.now() >= session.expiresAt) return { status: 'signed-out' }
  const querySignal = AbortSignal.any([signal, AbortSignal.timeout(15_000)])
  const [profile, wallet] = await Promise.allSettled([
    readPlatform('/api/v1/me/detail', session.token, querySignal),
    readPlatform('/api/v1/me/wallet/detail', session.token, querySignal),
  ])
  signal.throwIfAborted()
  if ((profile.status === 'fulfilled' && profile.value.expired) || (wallet.status === 'fulfilled' && wallet.value.expired)) {
    return { status: 'signed-out' }
  }
  const account = (profile.status === 'fulfilled' ? accountIdentity(profile.value.data) : undefined) ?? session.account
  if (account === undefined) throw new Error('Integer Cloud account profile is unavailable')
  const data = wallet.status === 'fulfilled' ? wallet.value.data : undefined
  const monetary = ['availableAmount', 'principalBalance', 'bonusBalance']
  if (data?.currency !== 'CNY' || !monetary.every(field => typeof data[field] === 'string' && /^-?\d+(?:\.\d+)?$/u.test(data[field]))) {
    return { status: 'signed-in', account, wallet: null }
  }
  const { currency, availableAmount, principalBalance, bonusBalance } = data
  return { status: 'signed-in', account, wallet: { currency, availableAmount, principalBalance, bonusBalance } }
}

/** 完成原生应用登录，返回仅供 Host 持有的会话。 */
export async function signInWithLogto({ clientId, signal, reauthenticate, onBrowser, onExchange, saveGrant }) {
  const callback = new URL('http://127.0.0.1/oauth/callback')
  const verifier = randomBytes(32).toString('base64url')
  const state = randomBytes(32).toString('base64url')
  const stateBytes = Buffer.from(state)
  const deadline = AbortSignal.timeout(180_000)
  const lifetime = AbortSignal.any([signal, deadline])
  const received = Promise.withResolvers()
  let accepted
  const server = createServer((request, response) => {
    if (request.method !== 'GET' || request.headers.host !== callback.host) {
      reply(response, 400, '登录请求无效', '请返回整数云桌面端重试')
      return
    }
    let url
    try { url = new URL(request.url ?? '/', callback) }
    catch (_error) { reply(response, 400, '登录地址无效', '请返回整数云桌面端重试'); return }
    if (url.origin !== callback.origin || url.pathname !== callback.pathname || accepted !== undefined || lifetime.aborted) {
      reply(response, 404, '登录请求已结束', '请返回整数云桌面端重试')
      return
    }
    const parameters = url.searchParams
    const savedState = Buffer.from(parameters.get('state') ?? '')
    if (parameters.getAll('state').length !== 1 || savedState.length !== stateBytes.length || !timingSafeEqual(savedState, stateBytes)) {
      reply(response, 400, '登录请求不匹配', '请返回整数云桌面端重试')
      return
    }
    accepted = response
    received.resolve(parameters.getAll('code').length === 1 && !parameters.has('error') ? parameters.get('code') : null)
  })
  const onAbort = () => received.resolve(null)
  lifetime.addEventListener('abort', onAbort, { once: true })
  try {
    lifetime.throwIfAborted()
    server.listen(0, callback.hostname)
    await once(server, 'listening', { signal: lifetime })
    const address = server.address()
    if (address === null || typeof address === 'string') throw new Error('Logto loopback port is unavailable')
    callback.port = String(address.port)
    const url = new URL(`${issuer}/auth`)
    const prompt = reauthenticate ? 'login consent' : 'consent'
    url.search = new URLSearchParams({ client_id: clientId, response_type: 'code', scope: 'openid profile offline_access', prompt, resource,
      redirect_uri: callback.href, state, code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'), }).toString()
    await onBrowser(url.href)
    const code = await received.promise
    lifetime.throwIfAborted()
    if (!code) throw new Error('Logto authorization did not return a code')
    onExchange()
    const tokenResponse = await fetch(`${issuer}/token`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.any([lifetime, AbortSignal.timeout(15_000)]),
      body: new URLSearchParams({ grant_type: 'authorization_code', client_id: clientId,
        redirect_uri: callback.href, code_verifier: verifier, code, resource }),
    })
    if (!tokenResponse.ok) throw new Error(`Logto token request failed (${tokenResponse.status})`)
    const grant = tokenGrant(await tokenResponse.json())
    const profile = await readLogtoProfile(grant, lifetime)
    if (profile.status !== 'signed-in') throw new Error('Integer Cloud did not confirm the account')
    lifetime.throwIfAborted()
    await saveGrant(grant.refreshToken, lifetime)
    reply(accepted, 200, '登录成功', '你可以关闭此页，回到整数云桌面端继续工作。')
    return { ...grant, account: profile.account }
  } catch (error) {
    if (accepted !== undefined) reply(accepted, 400, '登录未完成', '请返回整数云桌面端重试')
    if (deadline.aborted && !signal.aborted) throw deadline.reason
    throw error
  } finally {
    lifetime.removeEventListener('abort', onAbort)
    const closed = new Promise((resolve, reject) => {
      server.close(error => {
        if (error && error.code !== 'ERR_SERVER_NOT_RUNNING') reject(error)
        else resolve()
      })
    })
    // 先让正常的回调页面发完，再关掉还在等请求结束的其他连接。
    if (accepted !== undefined) await finished(accepted, { cleanup: true }).catch(() => undefined)
    server.closeAllConnections()
    await closed
  }
}
