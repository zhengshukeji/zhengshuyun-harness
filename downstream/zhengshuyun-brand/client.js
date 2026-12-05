/** 在工作区保留原有布局，只替换品牌所在的插槽。 */
window.__ModuleLoader__.load({
  id: '@zhengshuyun/dsh-brand',
  meta() {
    return {
      stylesheets: {
        'brand.css': {
          text: () => `
            .zhengshuyun-brand-text { white-space: nowrap; font-weight: 500; }
            .zhengshuyun-brand-toggle { display: none; }
            [data-sidebar-toggle] .zhengshuyun-brand-toggle { display: inline-flex; }
          `,
        },
      },
    }
  },
  factory(require) {
    const { createElement } = require('react')
    const { IconPanelLeftOutlineRegular } = require('@deepseek-ai/dsh-client-ui-primitives')
    const locale = 'zhengshuyunBrand'
    const messages = { name: '整数云' }

    function BrandText({ t }) {
      return createElement('span', { className: 'zhengshuyun-brand-text', lang: 'zh-CN' }, t('name'))
    }

    // 收起时上游用品牌图形表示展开按钮，替换后仍需提供可见的操作图标。
    function SidebarMark() {
      return createElement('span', { className: 'zhengshuyun-brand-toggle', 'aria-hidden': true },
        createElement(IconPanelLeftOutlineRegular, { size: 18 }))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(locale, { zh: messages, en: messages }))
        ctx.slots.inject('sidebar.brand.mark', () =>
          ctx.slots.inject('sidebar.brand.name', function* () {
            yield ctx.slots.register({ name: 'sidebar.brand.mark' }, SidebarMark)
            yield ctx.slots.register({ name: 'sidebar.brand.name', locale }, BrandText)
          }))
        ctx.slots.inject('conversation.hero.brand.mark', () =>
          ctx.slots.register({ name: 'conversation.hero.brand.mark', locale }, BrandText))
      },
    }
  },
})
