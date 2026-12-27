/** 在「我的」里合并整数云和已配置索引提供的 Git 插件更新。 */
import { createElement, Fragment } from 'react'
import gt from 'semver/functions/gt.js'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import { Button, IconArrowBigUpOutlineRegular, IconWarningOutlineRegular, Toast } from '@deepseek-ai/dsh-client-ui-primitives'
import { locale } from './locales.js'
import { marketIndex } from '../identity.mjs'
import { updateTarget } from '../plugin-update-target.mjs'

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

async function readCloudUpdates(refresh) {
  const response = await fetch('/api/zhengshuyun/plugin-updates' + (refresh ? '?refresh' : ''), { redirect: 'error' })
  if (!response.ok) throw new Error(`整数云插件更新检查失败（${response.status}）`)
  return response.json()
}

async function readUpdates(market, installed, refresh, current) {
  let sources = []
  let failed = false
  if (market) {
    try {
      const result = await market.listIndexes()
      if (!result.ok) throw result.error
      sources = result.value
    } catch (error) {
      if (current()) console.warn('读取插件索引列表失败', error)
      failed = true
    }
  }
  if (!current()) return
  const checks = sources.map(({ url }) => readIndex(market, url, installed, refresh, current))
  if (!sources.some(source => source.url === marketIndex) && [...installed.keys()].some(name => name.startsWith('@zhengshuyun/'))) {
    checks.push(readCloudUpdates(refresh))
  }
  const results = await Promise.allSettled(checks)
  const targets = new Map()
  // 按配置顺序合并，同版本保留第一个索引的提交，避免请求返回顺序影响更新目标。
  for (const result of results) {
    if (result.status === 'rejected') {
      failed = true
      if (current()) console.warn('插件索引检查失败', result.reason)
      continue
    }
    for (const target of result.value) {
      const pkg = installed.get(target.packageName)
      if (!pkg || pkg.version !== target.from || pkg.source !== target.source) continue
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
  ctx.inject(['layout', 'pluginNavigation', 'remote'], scope => {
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
    let discover = false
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
      const market = discover ? scope.get('remote:pluginMarket') : undefined
      void readUpdates(market, installed, refresh, current).then(result => {
        if (current()) updates.set(result)
      }).catch(error => {
        if (!current()) return
        console.warn('插件更新检查失败', error)
        updates.set({ targets: new Map(), failed: true })
      })
    }

    function sync() {
      const state = manager.getSnapshot()
      const visible = scope.layout.panelInfo.getSnapshot().activePanelId === 'plugins'
        && navigation.getSnapshot().tab === 'installed' && state.status === 'ready'
      const next = visible ? state.packages : undefined
      // Cordis 每次读取服务都会创建代理。只看「发现」是否启用，避免详情切换或刷新结束时覆盖仍在进行的检查。
      const nextDiscover = visible && scope.slots.entries('plugins.tab').some(entry => entry.options.id === 'discover')
      if (inventory === next && discover === nextDiscover) return
      inventory = next
      discover = nextDiscover
      check(state.refreshStatus !== 'idle')
    }

    scope.effect(function* () {
      yield manager.subscribe(sync)
      yield navigation.subscribe(sync)
      yield scope.layout.panelInfo.subscribe(sync)
      yield scope.slots.subscribe('plugins.tab', sync)
      yield scope.remote.$on('plugin-market/changed', () => { if (discover) check(false) })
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
