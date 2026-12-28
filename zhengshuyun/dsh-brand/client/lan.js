/** 桌面端只管理网卡和开关。地址、二维码、配对和设备列表沿用远程连接页面。 */
import { createElement as h, useEffect, useId, useState } from 'react'
import { Button, IconChevronDownOutlineRegular, Menu, Switch } from '@deepseek-ai/dsh-client-ui-primitives'

const path = '/api/zhengshuyun/lan'

/**
 * 局域网浏览器沿用桌面端的欢迎流程，不写入预览版说明的确认记录。
 * @param props - 设置页提供的引导步骤操作。
 * @returns 空内容。
 */
export function SkipPreviewNotice({ complete }) {
  useEffect(complete, [complete])
  return null
}

async function requestLan(address, signal) {
  try {
    const response = await fetch(address ? `${path}?address=${encodeURIComponent(address)}` : path, {
      method: address ? 'POST' : 'GET', signal, cache: 'no-store', redirect: 'error',
    })
    if (!response.ok) return null
    const state = await response.json()
    if (!Array.isArray(state.networks)) return null
    if (state.address !== null && (typeof state.address !== 'string' || !state.address)) return null
    return state
  } catch {
    return null
  }
}

/**
 * 设置页关闭后仍需跟踪网卡失效导致的自动关闭。访问已关闭时停止轮询。
 * @param lan - 侧栏与设置页共享的局域网访问状态。
 * @returns 刷新或切换访问的操作和停止监听的清理函数。
 */
export function watchLan(lan) {
  let pending
  let timer
  async function updateLan(address) {
    if (pending && (!address || lan.getSnapshot().busy)) return
    clearTimeout(timer)
    pending?.abort()
    pending = new AbortController()
    if (address) lan.set({ ...lan.getSnapshot(), busy: true })
    const { signal } = pending
    let state = await requestLan(address, signal)
    // 响应丢失时，监听可能已切换。只回读状态，不重复提交。
    if (address && !state && !signal.aborted) state = await requestLan(undefined, signal)
    if (signal.aborted) return
    pending = undefined
    const expected = address === 'off' ? null : address
    let error
    if (!state) error = 'lanFailed'
    else if (address && state.address !== expected) error = 'lanChangeFailed'
    if (!state || state.address) timer = setTimeout(() => { void updateLan() }, 5000)
    lan.set({ state, error, busy: false })
  }

  void updateLan()
  return {
    updateLan,
    dispose() {
      clearTimeout(timer)
      pending?.abort()
      lan.set({})
    },
  }
}

/**
 * @param props - 当前连接状态、刷新操作和本地化文案。
 * @returns 桌面局域网访问设置。
 */
export function LanAccess({ t, reload, useRemoteConnection, useLan, updateLan }) {
  const { state, busy, error } = useLan(value => value)
  const [selection, select] = useState()
  const [menu, setMenu] = useState(false)
  const description = useId()
  const available = useRemoteConnection(value => {
    if (value.phase === 'creating' || value.phase === 'cancelling') return null
    return value.deployment?.availability === 'available'
  })
  useEffect(() => {
    const refresh = () => { void updateLan() }
    refresh()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [updateLan])
  const unknown = state === null
  const enabled = Boolean(state?.address)
  useEffect(() => {
    if (state && available !== null && enabled !== available) reload()
  }, [state?.address, available, reload])

  const networks = state?.networks ?? []
  const selected = networks.find(item => item.address === (state?.address ?? selection)) ?? networks[0]
  const items = networks.map(({ address, name }) => ({ id: address, label: `${address} · ${name}` }))
  return h('section', { className: 'zhengshuyun-lan', 'aria-label': t('lan') },
    h('div', { className: 'zhengshuyun-lan-row' },
      h('h2', null, t('lan')),
      unknown && h(Button, { variant: 'outline', size: 'sm', disabled: busy, onClick: () => { void updateLan('off') } }, t('lanClose')),
      state && h(Switch, { checked: enabled, label: t('lan'), describedBy: description, disabled: busy || (!enabled && !selected),
        onChange: on => {
          if (!on) select(state.address)
          void updateLan(on ? selected.address : 'off')
        } })),
    h('p', { id: description }, t('lanWarning')),
    !enabled && items.length > 1 && h(Menu, {
      open: menu, onClose: () => setMenu(false), portal: true, align: 'start', items, selectedId: selected.address,
      onSelect: id => { select(id); setMenu(false) },
      anchor: h(Button, { variant: 'outline', size: 'sm', disabled: busy, 'aria-haspopup': 'menu', 'aria-expanded': menu,
        onClick: () => setMenu(!menu) }, `${selected.address} · ${selected.name}`, h(IconChevronDownOutlineRegular)),
    }),
    (error || (state && !enabled && !selected)) && h('div', { role: 'alert', className: 'zhengshuyun-lan-row' },
      t(error ?? 'lanOffline'),
      h(Button, { size: 'sm', variant: 'outline', disabled: busy, onClick: () => { void updateLan() } }, t('lanRefresh'))))
}
