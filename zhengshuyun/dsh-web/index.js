/**
 * 接入 Harness 原生网页搜索与抓取，额外提供独立的本地抓取工具。
 * @module @zhengshuyun/dsh-web
 */
import { BlockList } from 'node:net'
import { HarnessError } from '@deepseek-ai/dsh-llm'
import { registerLocalFetch } from './local-fetch.js'

export const name = 'zhengshuyun-web'
export const inject = ['loader', 'web', 'tools', 'credentials', 'zhengshuyunGateway']

function invalidResponse(cause) {
  return new HarnessError('整数云返回的网页数据格式异常。', 'WEB_PROVIDER_ERROR', { cause })
}

// 只看网址中的主机名，避免为每次云端抓取额外查询本机 DNS。
function createLocalUrlCheck() {
  const ranges = new BlockList()
  ranges.addAddress('0.0.0.0')
  ranges.addSubnet('10.0.0.0', 8)
  ranges.addSubnet('100.64.0.0', 10)
  ranges.addSubnet('127.0.0.0', 8)
  ranges.addSubnet('169.254.0.0', 16)
  ranges.addSubnet('172.16.0.0', 12)
  ranges.addSubnet('192.168.0.0', 16)
  ranges.addAddress('::', 'ipv6')
  ranges.addAddress('::1', 'ipv6')
  ranges.addSubnet('fc00::', 7, 'ipv6')
  ranges.addSubnet('fe80::', 10, 'ipv6')
  return url => {
    const host = URL.parse(url)?.hostname.replace(/\.$/u, '')
    if (!host) return false
    if (host.startsWith('[')) return ranges.check(host.slice(1, -1), 'ipv6')
    return !host.includes('.') || host.endsWith('.localhost') || host.endsWith('.local')
      || host.endsWith('.lan') || host.endsWith('.internal') || ranges.check(host)
  }
}

function source(item) {
  if (typeof item?.url !== 'string' || !item.url) throw invalidResponse()
  const result = { url: item.url }
  for (const field of ['title', 'snippet', 'summary', 'date']) {
    const value = item[field]
    if (value == null || value === '') continue
    if (typeof value !== 'string') throw invalidResponse()
    result[field === 'date' ? 'publishedAt' : field] = value
  }
  return result
}

async function post(ctx, tool, body, requestSignal) {
  const gateway = ctx.zhengshuyunGateway
  let access
  try {
    requestSignal?.throwIfAborted()
    access = await gateway.authorize(requestSignal)
    const key = access && await ctx.credentials.resolve(access.ref)
    if (!key?.value) {
      throw new HarnessError('请在整数云账号设置中检查登录状态和当前 API Key 的授权。', 'WEB_PROVIDER_CREDENTIAL_MISSING')
    }
    const { signal } = access
    signal.throwIfAborted()
    const response = await fetch(`${access.baseURL}/tools/${tool}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key.value}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error',
      signal,
    })
    let payload
    try {
      payload = await response.json()
    } catch (error) {
      // 网关错误页可能没有 JSON 正文，此时仍保留 HTTP 状态和请求编号。
      if (response.ok) throw invalidResponse(error)
    }
    signal.throwIfAborted()
    if (!response.ok || payload?.error) {
      const message = gateway.formatResponseFailure(payload?.error?.message ?? payload?.message, response.status)
      const id = gateway.formatResponseFailure(response.headers.get('x-request-id') ?? payload?.request_id)
      const suffix = id ? `（请求 ID ${id}）` : ''
      throw new HarnessError(`整数云联网失败，${message ?? '请检查服务状态'}${suffix}`, 'WEB_PROVIDER_ERROR')
    }
    return payload
  } catch (error) {
    requestSignal?.throwIfAborted()
    if (access?.signal.aborted || error?.name === 'AbortError') {
      throw new HarnessError('整数云联网请求已取消。', 'WEB_ABORTED', { cause: error })
    }
    if (error instanceof HarnessError) throw error
    throw new HarnessError('无法连接整数云，请检查网络和账号状态。', 'WEB_PROVIDER_ERROR', { cause: error })
  }
}

/**
 * @param ctx - 提供网页工具和当前桌面账号授权的 Host 上下文。
 * @returns 两个网页提供方和本地工具完成注册后返回。
 */
export async function apply(ctx) {
  await registerLocalFetch(ctx)
  const provider = {
    id: 'zhengshuyun',
    title: '整数云',
    available: () => true,
    ready: () => ctx.zhengshuyunGateway.hasKey(),
  }
  ctx.web.registerSearchProvider({
    ...provider,
    description: {
      zh: '使用当前整数云 API Key 搜索网页。',
      en: 'Search the web with your current Integer Cloud API key.',
    },
    async search({ query, maxResults }, signal) {
      const payload = await post(ctx, 'search', { query, count: maxResults, need_content: false }, signal)
      if (!Array.isArray(payload?.results)) throw invalidResponse()
      return { sources: payload.results.map(source), truncated: false }
    },
  })
  const isLocalUrl = createLocalUrlCheck()
  ctx.web.registerFetchProvider({
    ...provider,
    description: {
      zh: '使用当前整数云 API Key 读取网页正文。未获取有效正文时，模型可改用本机抓取。',
      en: 'Read pages with your current Integer Cloud API key. If the content is unavailable, the model can try a local fetch.',
    },
    async fetch({ url }, signal) {
      signal?.throwIfAborted()
      if (isLocalUrl(url)) {
        throw new HarnessError('整数云无法访问本机或内网地址。若用户指定了该网址，请改用 web_fetch_local。', 'WEB_BLOCKED_URL')
      }
      const payload = await post(ctx, 'fetch', { url }, signal)
      if (typeof payload?.content !== 'string') throw invalidResponse()
      return { url, statusCode: 200, body: { kind: 'text', content: payload.content }, truncated: false }
    },
  })
}
