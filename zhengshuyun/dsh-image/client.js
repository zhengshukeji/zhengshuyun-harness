/** 复用会话的问答通道、附件加载器和图库。 */
import { ImageModel } from './image-model.jsx'

export const inject = ['uiConversation', 'slots', 'locale']

const kind = 'zhengshuyun-image'
const locale = 'zhengshuyunImage'
const messages = {
  zh: {
    countdown: '({seconds}s)', send: '发送', refresh: '刷新', placeholder: '输入新要求，本次不出图',
    billing: '按模型计费', unavailable: '当前无法提交，请稍后重试。',
  },
  en: {
    countdown: '({seconds}s)', send: 'Send', refresh: 'Refresh', placeholder: 'Send new instructions instead',
    billing: 'Billed at the model’s rate', unavailable: 'Unable to submit. Please try again.',
  },
}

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

/** @param ctx - 提供问答插槽和会话渲染器的客户端上下文。 */
export function apply(ctx) {
  ctx.effect(() => ctx.locale.register(locale, messages))
  ctx.slots.inject('conversation.composer', () => ctx.slots.register({
    name: 'conversation.composer', priority: -1, locale,
    select: ({ pendingInteraction: pending }) => {
      if (pending?.kind !== 'question' || pending.callId !== undefined || pending.questions.length !== 1) return null
      const [question] = pending.questions
      // 普通提问也能自定义 ID，但不会传入插件提供的补充说明。
      if (question.id !== 'zhengshuyun-image-model' || question.detail === undefined || question.intent) return null
      return question.options?.length >= 2 ? pending : null
    },
  }, ImageModel))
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
}
