/** 在工具过程之外显示已交付的图片，复用会话的附件加载器和图库。 */
window.__ModuleLoader__.load({
  id: '@zhengshuyun/dsh-image',
  factory() {
    const kind = 'zhengshuyun-image'

    function isImage(part) {
      const ref = part?.attachment
      return part?.type === 'image' && typeof ref?.attachmentId === 'string' && ref.attachmentId.length > 0
        && ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(ref.mediaType)
        && [ref.width, ref.height, ref.bytes].every(n => Number.isSafeInteger(n) && n > 0)
    }

    // 标准模式保留工具行，智能模式用图库替换本插件的附件通知。跳过上下文压缩等替换事件。
    function matchImage(event) {
      if (event.surfaceOp !== 'append') return null
      const tool = event.type === 'tool/result'
      const message = tool ? event.data.message : event.data
      const marker = tool ? event.data.meta : message.source
      if (marker?.kind !== kind || message?.isError || !Array.isArray(message?.content) || !message.content.some(isImage)) return null
      return { id: String(event.seq), role: 'start', ...(tool ? {} : { exclusive: true }) }
    }

    function ImagePreview({ node, loadImage, renderFactorySlot }) {
      return renderFactorySlot('conversation.images.content', {
        images: node.data.images, loadImage, align: 'start',
      })
    }

    return {
      inject: ['uiConversation', 'slots'],
      apply(ctx) {
        ctx.uiConversation.events.register({
          kind, target: 'chat',
          match: { 'tool/result': matchImage, 'user/message': matchImage },
          start(_context, { event }) {
            const message = event.type === 'tool/result' ? event.data.message : event.data
            return message.content.filter(isImage).map(({ attachment }) => ({ attachment }))
          },
          update: context => context.state,
          buildViewNode({ key, id, start, state }) {
            if (!start || !state?.length) return null
            return {
              key, id, kind, target: 'chat', anchorSeq: start.event.seq, location: start.location,
              visibility: 'visible', groupTree: 'turn', data: { images: state },
            }
          },
        })
        ctx.slots.inject('conversation.chat.node', () =>
          ctx.slots.register({ name: 'conversation.chat.node', key: kind }, ImagePreview))
      },
    }
  },
})
