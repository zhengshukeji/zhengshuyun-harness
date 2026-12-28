/** 桌面端按需开放一张网卡，浏览器登录和设备管理由官方远程连接插件负责。 */
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { BlockList } from 'node:net'
import { networkInterfaces } from 'node:os'
import { appName } from './identity.mjs'

const privateNetworks = new BlockList()
privateNetworks.addSubnet('10.0.0.0', 8)
privateNetworks.addSubnet('172.16.0.0', 12)
privateNetworks.addSubnet('192.168.0.0', 16)

function interfaces() {
  return Object.entries(networkInterfaces()).flatMap(([name, entries]) => (entries ?? [])
    .filter(({ family, internal, address, cidr }) => family === 'IPv4' && !internal && cidr && privateNetworks.check(address))
    .map(({ address, cidr }) => ({ name, address, cidr })))
}

function admission({ address, cidr }) {
  const subnet = new BlockList()
  subnet.addSubnet(address, Number(cidr.split('/')[1]))
  return request => {
    const source = request.socket.remoteAddress
    if (!source || !privateNetworks.check(source) || !subnet.check(source)) return false
    const url = URL.parse(request.url, 'http://localhost')
    return url !== null && !url.pathname.startsWith('/api/zhengshuyun/')
  }
}

// 浏览器在客户端插件加载前就会读取图标和主屏幕清单。
function registerBrowserIdentity(ctx) {
  const icon = readFileSync(new URL('./windows/icon.png', import.meta.url))
  const manifest = JSON.stringify({
    name: appName, short_name: appName, start_url: './', scope: './', display: 'standalone',
    background_color: '#ffffff', theme_color: '#ffffff',
    icons: [{ src: './icon-512.png', sizes: '512x512', type: 'image/png' }],
  })
  const asset = (path, type, body) => ctx.effect(() => ctx.webServer.register({
    kind: 'exact', path, auth: 'anonymous',
    resource: async () => new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': 'no-cache' } }),
  }))
  asset('/manifest.webmanifest', 'application/manifest+json', manifest)
  asset('/apple-touch-icon.png', 'image/png', icon)
  asset('/icon-512.png', 'image/png', icon)
  ctx.effect(() => ctx.webServer.tapIndex(html => html
    .replace(/name="apple-mobile-web-app-title" content="[^"]*"/u, `name="apple-mobile-web-app-title" content="${appName}"`)
    .replace(/type="image\/svg\+xml" href="[^"]*favicon(?:-dark)?\.svg"/gu, 'type="image/png" href="./icon-512.png"')))
}

/** @param ctx - 已注入桌面身份、设备目录和远程连接的插件作用域。 */
export function registerLan(ctx) {
  registerBrowserIdentity(ctx)
  const { peer } = ctx.desktopPeer
  const { webServer, remoteConnection } = ctx
  const platform = { darwin: 'macos', win32: 'windows' }[process.platform] ?? process.platform
  ctx.effect(() => ctx.deviceHub.bind(peer, {
    id: randomUUID(), kind: 'desktop', platform, secure: webServer.protocol === 'https:', loginAt: Date.now(),
  }))
  ctx.on('webserver/index-inject', (table, reader) => {
    if (reader === peer) table.push({ kind: 'global', name: '__DSH_DESKTOP_REMOTE__', value: true })
  })

  let active
  let changing = false

  async function start(network) {
    const stop = await ctx.effect(async () => {
      const close = await webServer.listenAdditional(network.address, admission(network))
      // 网卡消失或子网变化时停止监听，不自动切到另一张网卡。
      const timer = setInterval(() => {
        try {
          if (interfaces().some(item => item.name === network.name && item.cidr === network.cidr)) return
        } catch (error) {
          ctx.logger.warn('无法确认网卡状态，正在关闭局域网访问', error)
        }
        void stop().catch(error => ctx.logger.error(error))
      }, 5000)
      return async () => {
        clearInterval(timer)
        active = undefined
        try { remoteConnection.clearInvitations() } finally { await close() }
      }
    })
    active = { address: network.address, stop }
  }

  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/api/zhengshuyun/lan', auth: 'required',
    async handler(request, response, reader) {
      const send = (status, data) => {
        response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
        response.end(JSON.stringify(data))
      }
      if (reader !== peer || request.socket.localAddress !== '127.0.0.1') return send(403)
      // 切换完成前，回读不能把上一次的状态当作最终结果。
      if (changing) return send(409)
      if (request.method === 'POST') {
        const address = new URL(request.url, 'http://localhost').searchParams.get('address')
        const network = address === 'off' ? undefined : interfaces().find(item => item.address === address)
        if (!network && address !== 'off') return send(400)
        if (active && network && address !== active.address) return send(409)
        changing = true
        try {
          if (!network) await active?.stop()
          else if (!active) await start(network)
        } catch (error) {
          ctx.logger.warn('局域网访问设置失败', error)
          return send(503)
        } finally {
          changing = false
        }
      } else if (request.method !== 'GET') return send(405)
      send(200, { networks: interfaces(), address: active?.address ?? null })
    },
  }))
}
