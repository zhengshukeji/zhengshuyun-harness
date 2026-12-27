/** 桌面端未配置整数云索引时，只检查整数云的 Git 插件。 */
import { createRequire } from 'node:module'
import { marketIndex } from './identity.mjs'
import { updateTarget } from './plugin-update-target.mjs'

/** @param ctx - 桌面 Host 的插件管理器、运行时和本地请求通道。 */
export function registerPluginUpdates(ctx) {
  const lifetime = new AbortController()
  ctx.effect(() => () => lifetime.abort())
  let cached
  let pending

  async function readIndex(parseMarketIndex) {
    const response = await fetch(marketIndex, {
      signal: AbortSignal.any([lifetime.signal, AbortSignal.timeout(15_000)]),
      redirect: 'error', headers: { accept: 'application/json' },
    })
    if (!response.ok) {
      await response.body?.cancel()
      throw new Error(`整数云插件索引请求失败（${response.status}）`)
    }
    // 与「发现」的默认限制一致，按解压后的实际字节数检查。
    const chunks = []
    let size = 0
    for await (const chunk of response.body ?? []) {
      size += chunk.byteLength
      if (size > 128 * 1024 * 1024) throw new Error('整数云插件索引超过 128 MiB')
      chunks.push(chunk)
    }
    const { plugins } = parseMarketIndex(JSON.parse(Buffer.concat(chunks).toString('utf8')), marketIndex)
    const owned = plugins.filter(plugin => plugin.name.startsWith('@zhengshuyun/'))
    cached = { plugins: owned, expires: Date.now() + 10 * 60_000 }
    return owned
  }

  async function updates(refresh) {
    // 从桌面自带的 DSH 安装目录加载校验器，不解析用户安装的同名包。
    const runtime = createRequire(ctx.profileContext.installAnchor)
    const { parseMarketIndex, marketInstallTarget } = runtime('@deepseek-ai/dsh-plugin-market-index')
    const { pinnedGitOrigin } = runtime('@deepseek-ai/dsh-plugin-manager')
    const { evaluatePluginCompatibility, getDshRuntimeVersion } = runtime('@deepseek-ai/dsh-app-boot')
    const { gt } = runtime('semver')
    if (!cached || refresh || cached.expires <= Date.now()) {
      pending ??= readIndex(parseMarketIndex).finally(() => { pending = undefined })
    }
    const plugins = pending ? await pending : cached.plugins
    const bundles = await ctx.pluginManager.listBundles({ names: plugins.map(plugin => plugin.name) })
    const { exemptions } = ctx.pluginManager.listVersionExemptions()
    const runtimeVersion = getDshRuntimeVersion()
    const targets = []
    for (const { name, versions } of plugins) {
      const pkg = bundles.find(bundle => bundle.name === name)
      if (pkg?.update !== 'git' || !pkg.source || !pkg.version) continue
      const origin = pinnedGitOrigin(pkg.source)
      if (!origin) continue
      const candidates = versions.map(({ version, source, engines }) => {
        const install = marketInstallTarget(name, { version, source })
        const issue = evaluatePluginCompatibility({ name, version, engines }, exemptions, runtimeVersion)
        return {
          version, install,
          update: gt(version, pkg.version) && pinnedGitOrigin(install.spec) === origin,
          compatibility: { compatible: !issue, exempted: issue?.exempted },
        }
      })
      const target = updateTarget({ versions: candidates })
      if (target) targets.push({ packageName: name, version: target.version, spec: target.install.spec, from: pkg.version, source: pkg.source })
    }
    return targets
  }

  ctx.effect(() => ctx.connection.fetch.register({
    path: '/api/zhengshuyun/plugin-updates', methods: ['GET'], requestBody: 'buffered',
    async fetch(request) {
      try {
        const targets = await updates(new URL(request.url).searchParams.has('refresh'))
        return Response.json(targets, { headers: { 'cache-control': 'no-store' } })
      } catch (error) {
        if (!lifetime.signal.aborted) ctx.logger.warn('整数云插件更新检查失败', error)
        return new Response(null, { status: 502 })
      }
    },
  }))
}
