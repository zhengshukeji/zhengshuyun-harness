/** 同一会话中切换密钥，回放云端空正文和内网地址触发的独立本机抓取。 */
import { deepStrictEqual, equal } from 'node:assert/strict'
import { createRequire } from 'node:module'

const { MockAgent, getGlobalDispatcher, setGlobalDispatcher } =
  createRequire(import.meta.resolve('@deepseek-ai/dsh-web-fetch-http'))('undici')

/** @param ctx - 回放进程内的插件上下文。 */
export function apply(ctx) {
  const baseURL = 'https://zhengshuyun.com/v1'
  const url = 'https://example.test/menu'
  let ref = 'DSH_SNAPSHOT_SEARCH_KEY'
  ctx.provide('zhengshuyunGateway', {
    hasKey: async () => true,
    authorize: async signal => ({ baseURL, ref, signal }),
  })
  ctx.effect(() => {
    const original = globalThis.fetch
    const dispatcher = getGlobalDispatcher()
    const local = new MockAgent()
    local.disableNetConnect()
    local.get('https://example.test').intercept({ method: 'GET', path: '/menu' }).reply(200, ({ headers }) => {
      const sent = new Headers(headers)
      equal(sent.has('authorization'), false)
      equal(sent.has('cookie'), false)
      return '<h1>Menu</h1><p>Tea — $2</p>'
    }, { headers: { 'content-type': 'text/html; charset=utf-8' } })
    local.get('http://192.168.1.20').intercept({ method: 'GET', path: '/menu' })
      .reply(200, 'Tea — $1', { headers: { 'content-type': 'text/plain; charset=utf-8' } })
    setGlobalDispatcher(local)
    globalThis.fetch = async (input, init) => {
      equal(init.method, 'POST')
      equal(init.redirect, 'error')
      const body = JSON.parse(init.body)
      if (input === `${baseURL}/tools/search`) {
        equal(init.headers.authorization, 'Bearer first-snapshot-key')
        deepStrictEqual(body, { query: 'tea menu', count: 10, need_content: false })
        ref = 'DSH_SNAPSHOT_FETCH_KEY'
        return Response.json({ results: [{ url, title: 'Menu', snippet: 'Tea', summary: 'Tea menu', date: null }] })
      }
      equal(input, `${baseURL}/tools/fetch`)
      equal(init.headers.authorization, 'Bearer second-snapshot-key')
      deepStrictEqual(body, { url })
      return Response.json({ title: 'Menu', content: '' })
    }
    return () => {
      globalThis.fetch = original
      setGlobalDispatcher(dispatcher)
      return local.close()
    }
  })
}
