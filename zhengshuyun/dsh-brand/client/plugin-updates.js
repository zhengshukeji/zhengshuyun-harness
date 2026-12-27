/** 在「我的」里合并已配置索引提供的 Git 插件更新。 */
import { createElement, Fragment } from 'react'
import gt from 'semver/functions/gt.js'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { Button, IconArrowBigUpOutlineRegular, IconWarningOutlineRegular, Toast } from '@deepseek-ai/dsh-client-ui-primitives'
import { locale } from './locales.js'

// 与「发现」一致，优先使用展示版本，否则取可安装的最新稳定版。来源和版本由 Host 校验。
function updateTarget({ versions, defaultVersion }) {
  const eligible = item => item.update && (item.compatibility.compatible || item.compatibility.exempted)
  const presented = versions.find(item => item.version === defaultVersion) ?? versions[0]
  if (eligible(presented)) return presented
  return versions.find(item => eligible(item) && !item.version.split('+')[0].includes('-'))
}

async function readIndex(market, url, installed, refresh, current) {
  const pending = new Map(installed)
  const targets = []
  let offset = 0
  let fetchedAt
  while (current() && offset !== null && pending.size) {
    const page = await market.search(url, {
      sort: { kind: 'index' }, offset, limit: 100,
      ...offset === 0 ? { refresh } : { fetchedAt },
    })
    if (!page.ok) throw page.error
    if (fetchedAt !== undefined && page.value.fetchedAt !== fetchedAt) throw new Error('检查期间插件索引已变化')
    fetchedAt = page.value.fetchedAt
    offset = page.value.nextOffset
    for (const entry of page.value.entries) {
      const pkg = pending.get(entry.name)
      pending.delete(entry.name)
      if (!pkg || pkg.version !== entry.installation.installedVersion) continue
      const target = updateTarget(entry)
      if (target) targets.push({
        packageName: pkg.name, version: target.version, spec: target.install.spec, from: pkg.version, source: pkg.source,
      })
    }
  }
  return targets
}

async function readUpdates(market, installed, refresh, current) {
  const sources = await market.listIndexes()
  if (!sources.ok) throw sources.error
  const results = await Promise.allSettled(sources.value.map(({ url }) => readIndex(market, url, installed, refresh, current)))
  const targets = new Map()
  let failed = false
  // 按配置顺序合并，同版本保留第一个索引的提交，避免请求返回顺序影响更新目标。
  for (const result of results) {
    if (result.status === 'rejected') {
      failed = true
      if (current()) console.warn('插件索引检查失败', result.reason)
      continue
    }
    for (const target of result.value) {
      const previous = targets.get(target.packageName)
      if (!previous || gt(target.version, previous.version)) targets.set(target.packageName, target)
    }
  }
  return { targets, failed }
}

function PluginUpdateFeedback({ useMarketUpdates, dismiss, t }) {
  const { targets, failed } = useMarketUpdates(state => state)
  if (!targets.size && !failed) return null
  const buttons = Array.from(targets.keys(), name =>
    `[data-mine-group="installed"] [data-plugin-package="${CSS.escape(name)}"] > button`).join(',')
  return createElement(Fragment, null,
    buttons && createElement('style', null, `${buttons} { &::after { content: ""; } & > svg { order: 1; } }`),
    failed && createElement(Toast, { text: t('pluginIndexError'), icon: createElement(IconWarningOutlineRegular), onDone: dismiss }),
  )
}

function PluginUpdateAction({ subject, useMarketUpdates, useManager, open, t }) {
  const name = subject.kind === 'bundle' ? subject.pkg.name : undefined
  const target = useMarketUpdates(state => state.targets.get(name))
  const disabled = useManager(state => state.update !== null || state.install.open || state.busy.length > 0)
  if (!target) return null
  return createElement(Button, {
    variant: subject.pkg.enabled ? 'primary' : 'outline', size: 'md', className: 'zhengshuyun-plugin-update',
    icon: createElement(IconArrowBigUpOutlineRegular, { size: 13 }), disabled, onClick: () => open(target),
  }, t('updatePlugin', { version: target.version }))
}

/** @param ctx - 提供插件页、远程市场和布局状态的桌面品牌上下文。 */
export function registerPluginUpdates(ctx) {
  ctx.inject(['layout', 'pluginNavigation', 'remote', 'remote:pluginMarket'], scope => {
    // 插件页在注册导航服务前创建共享的导航实例和更新弹窗。上游移除入口时仍可通过「发现」更新。
    const panel = scope.slots.entriesOfSlot('main').find(entry => entry.options.key === 'plugins')
    const face = panel?.inject?.()
    const manager = face?.hooks?.pluginManager
    const navigation = panel?.store?.create?.()
    if (!manager || !navigation || typeof face.openGitUpdate !== 'function') {
      console.warn('无法接入插件详情页的更新弹窗，请在「发现」中更新插件')
      return
    }

    const updates = createSnapshotStore({ targets: new Map(), failed: false })
    let generation = 0
    let inventory
    function check(refresh) {
      const id = ++generation
      const current = () => generation === id
      const installed = new Map((inventory ?? []).filter(pkg => pkg.update === 'git').map(pkg => [pkg.name, pkg]))
      // 刷新期间保留未变化的插件提示，已卸载、换源或升级的插件立即移除。
      const retained = new Map([...updates.getSnapshot().targets].filter(([name, target]) => {
        const pkg = installed.get(name)
        return pkg && pkg.version === target.from && pkg.source === target.source
      }))
      updates.set({ targets: retained, failed: false })
      if (!installed.size) return
      void readUpdates(scope.remote.pluginMarket, installed, refresh, current).then(result => {
        if (current()) updates.set(result)
      }).catch(error => {
        if (!current()) return
        console.warn('插件更新检查失败', error)
        updates.set({ targets: new Map(), failed: true })
      })
    }

    function sync() {
      const state = manager.getSnapshot()
      // 禁用自定义插件索引后，客户端仍能拿到远程接口，但 Host 已撤下路由。
      const visible = scope.layout.panelInfo.getSnapshot().activePanelId === 'plugins'
        && navigation.getSnapshot().tab === 'installed' && state.status === 'ready'
        && scope.slots.entries('plugins.tab').some(entry => entry.options.id === 'discover')
      const next = visible ? state.packages : undefined
      if (inventory === next) return
      inventory = next
      check(state.refreshStatus !== 'idle')
    }

    scope.effect(function* () {
      yield manager.subscribe(sync)
      yield navigation.subscribe(sync)
      yield scope.layout.panelInfo.subscribe(sync)
      yield scope.slots.subscribe('plugins.tab', sync)
      yield scope.remote.$on('plugin-market/changed', () => check(false))
      yield () => { ++generation }
      sync()
    })
    scope.slots.inject('shell.overlay', () => scope.slots.register({
      name: 'shell.overlay', id: 'zhengshuyun-plugin-updates', locale,
      inject: () => ({
        hooks: { marketUpdates: updates },
        dismiss: () => updates.set({ ...updates.getSnapshot(), failed: false }),
      }),
    }, PluginUpdateFeedback))
    scope.slots.inject('plugins.detail.actions', () => scope.slots.register({
      name: 'plugins.detail.actions', id: 'zhengshuyun-plugin-update', locale,
      inject: () => ({
        hooks: { marketUpdates: updates, manager },
        open: target => {
          if (updates.getSnapshot().targets.get(target.packageName) === target) face.openGitUpdate(target)
        },
      }),
    }, PluginUpdateAction))
  })
}
