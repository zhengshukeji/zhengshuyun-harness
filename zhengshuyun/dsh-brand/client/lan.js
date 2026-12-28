/** 桌面端只管理网卡和开关。地址、二维码、配对和设备列表沿用远程连接页面。 */
import { createElement as h, useCallback, useEffect, useId, useRef, useState } from 'react'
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
 * @param props - 当前连接状态、刷新操作和本地化文案。
 * @returns 桌面局域网访问设置。
 */
export function LanAccess({ t, reload, useRemoteConnection }) {
  const [state, setState] = useState()
  const [selection, select] = useState()
  const [menu, setMenu] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState()
  const pending = useRef()
  const description = useId()
  const available = useRemoteConnection(value => {
    if (value.phase === 'creating' || value.phase === 'cancelling') return null
    return value.deployment?.availability === 'available'
  })
  const update = useCallback(async address => {
    if (pending.current && !address) return
    pending.current?.abort()
    const controller = new AbortController()
    pending.current = controller
    if (address) setBusy(true)
    const { signal } = controller
    let next = await requestLan(address, signal)
    // 响应丢失时，监听可能已切换。只回读状态，不重复提交。
    if (address && !next && !signal.aborted) next = await requestLan(undefined, signal)
    if (signal.aborted) return
    pending.current = undefined
    setBusy(false)
    setState(next)
    if (next?.address) select(next.address)
    const expected = address === 'off' ? null : address
    if (!next) setError('lanFailed')
    else if (address && next.address !== expected) setError('lanChangeFailed')
    else setError(undefined)
  }, [])

  useEffect(() => {
    const refresh = () => { void update() }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      pending.current?.abort()
      pending.current = undefined
    }
  }, [update])
  const unknown = state === null
  const enabled = Boolean(state?.address)
  useEffect(() => {
    if (!enabled && !unknown) return
    const timer = setInterval(() => { void update() }, 5000)
    return () => clearInterval(timer)
  }, [enabled, unknown, update])
  useEffect(() => {
    if (state && available !== null && enabled !== available) reload()
  }, [state?.address, available, reload])

  const networks = state?.networks ?? []
  const selected = networks.find(item => item.address === (state?.address ?? selection)) ?? networks[0]
  const items = networks.map(({ address, name }) => ({ id: address, label: `${address} · ${name}` }))
  return h('section', { className: 'zhengshuyun-lan', 'aria-label': t('lan') },
    h('div', { className: 'zhengshuyun-lan-row' },
      h('h2', null, t('lan')),
      unknown && h(Button, { variant: 'outline', size: 'sm', disabled: busy, onClick: () => { void update('off') } }, t('lanClose')),
      state && h(Switch, { checked: enabled, label: t('lan'), describedBy: description, disabled: busy || (!enabled && !selected),
        onChange: on => { void update(on ? selected.address : 'off') } })),
    h('p', { id: description }, t('lanWarning')),
    !enabled && items.length > 1 && h(Menu, {
      open: menu, onClose: () => setMenu(false), portal: true, align: 'start', items, selectedId: selected.address,
      onSelect: id => { select(id); setMenu(false) },
      anchor: h(Button, { variant: 'outline', size: 'sm', disabled: busy, 'aria-haspopup': 'menu', 'aria-expanded': menu,
        onClick: () => setMenu(!menu) }, `${selected.address} · ${selected.name}`, h(IconChevronDownOutlineRegular)),
    }),
    (error || (state && !enabled && !selected)) && h('div', { role: 'alert', className: 'zhengshuyun-lan-row' },
      t(error ?? 'lanOffline'),
      h(Button, { size: 'sm', variant: 'outline', disabled: busy, onClick: () => { void update() } }, t('lanRefresh'))))
}
