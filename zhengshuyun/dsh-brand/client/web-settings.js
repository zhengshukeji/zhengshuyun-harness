/** 整数云联网沿用账号设置，无需跳转到单独的插件页。 */

/** @param ctx - 桌面品牌插件的客户端上下文。 */
export function registerWebProviderHints(ctx) {
  const slot = 'plugins.item'
  ctx.slots.inject(slot, () => {
    const root = document.documentElement
    let unsubscribe
    function update(state) {
      root.toggleAttribute('data-zhengshuyun-search', state?.search.selected === 'zhengshuyun')
      root.toggleAttribute('data-zhengshuyun-fetch', state?.fetch.selected === 'zhengshuyun')
    }
    function connect() {
      unsubscribe?.()
      const card = ctx.slots.entries(slot).find(entry =>
        entry.options.id === 'web-search' && entry.locale === 'settings.webSearch')
      const store = card?.inject?.().hooks.webSearchCard
      const refresh = () => update(store?.getSnapshot())
      unsubscribe = store?.subscribe(refresh)
      refresh()
    }
    connect()
    const stop = ctx.slots.subscribe(slot, connect)
    return () => {
      stop()
      unsubscribe?.()
      update()
    }
  })
}
