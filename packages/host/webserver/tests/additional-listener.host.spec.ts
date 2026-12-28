/** 附加监听共享路由和认证，关闭时只清理自己的连接。 */
import { once } from 'node:events'
import { connect } from 'node:net'
import { Context } from '@deepseek-ai/cordis'
import { expect, it, onTestFinished } from 'vitest'
import WebServer from '../src/index.ts'

it('shares admission and routes but closes only the additional listener and its upgraded sockets', async () => {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  await ctx.plugin(WebServer, { host: '127.0.0.1', port: 0 }).await()
  const server = ctx.webServer
  const primary = server.getOrigin()
  const extra = `http://[::1]:${String(server.port)}`
  ctx.on('webserver/authorize', (_request, policy) => policy === 'anonymous' ? { kind: 'allow' } : { kind: 'deny', status: 401 })
  ctx.effect(() => server.register({ kind: 'exact', path: '/', auth: 'anonymous', handler(_req, res) { res.end('ready') } }))
  ctx.effect(() => server.register({ kind: 'exact', path: '/private', handler(_req, res) { res.end() } }))
  ctx.effect(() => server.registerUpgrade({
    path: '/socket', auth: 'anonymous',
    handler(_req, socket) { socket.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: probe\r\n\r\n') },
  }))

  await expect(server.listenAdditional('0.0.0.0', () => true)).rejects.toThrow('wildcard')
  await expect(server.listenAdditional('127.0.0.1', () => true)).rejects.toMatchObject({ code: 'EADDRINUSE' })
  expect(server.additionalOrigin).toBeUndefined()
  const close = await server.listenAdditional('::1', req => req.url !== '/blocked')
  expect(server.additionalOrigin).toBe(extra)
  expect(server.getOrigin()).toBe(primary)
  expect(await (await fetch(extra)).text()).toBe('ready')
  expect((await fetch(extra + '/private')).status).toBe(401)
  expect((await fetch(extra + '/blocked')).status).toBe(403)
  expect((await fetch(extra, { headers: { origin: primary } })).status).toBe(403)
  await expect(server.listenAdditional('::1', () => true)).rejects.toThrow('unavailable')

  const socket = connect(server.port!, '::1')
  const closed = once(socket, 'close')
  onTestFinished(async () => { socket.destroy(); await closed })
  const upgraded = once(socket, 'data')
  socket.write(`GET /socket HTTP/1.1\r\nHost: ${new URL(extra).host}\r\nConnection: Upgrade\r\nUpgrade: probe\r\n\r\n`)
  expect(String((await upgraded)[0])).toContain('101 Switching Protocols')
  await close()
  await closed
  expect(server.additionalOrigin).toBeUndefined()
  expect(await (await fetch(primary)).text()).toBe('ready')
  const plugin = ctx.plugin({
    inject: ['webServer'],
    async apply(scope: Context) { await scope.webServer.listenAdditional('::1', () => true) },
  })
  await plugin.await()
  expect(server.additionalOrigin).toBe(extra)
  await plugin.dispose()
  expect(server.additionalOrigin).toBeUndefined()
})
