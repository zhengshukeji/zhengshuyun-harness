/** 复用会话的问答通道、附件加载器和图库。 */
import { createElement, useEffect, useState } from 'react'
import { Button } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { ImageModel } from './image-model.jsx'
import { loadOriginal, originalFile } from './original-file.js'

export const inject = ['uiConversation', 'slots', 'locale', 'remote', 'remote:workspaceFiles']

const kind = 'zhengshuyun-image'
const locale = 'zhengshuyunImage'
const messages = {
  zh: {
    countdown: '({seconds}s)', send: '发送', refresh: '刷新', placeholder: '补充或修改要求',
    billing: '按模型计费', unavailable: '当前无法提交，请稍后重试。',
    loadingOriginal: '正在加载原图…', retryOriginal: '原图加载失败，点击重试',
  },
  en: {
    countdown: '({seconds}s)', send: 'Send', refresh: 'Refresh', placeholder: 'Add or change instructions',
    billing: 'Billed at the model’s rate', unavailable: 'Unable to submit. Please try again.',
    loadingOriginal: 'Loading original…', retryOriginal: 'Could not load original. Retry',
  },
}

function isImage(part) {
  const ref = part?.attachment
  return part?.type === 'image' && typeof ref?.attachmentId === 'string' && ref.attachmentId.length > 0
    && ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(ref.mediaType)
    && [ref.width, ref.height, ref.bytes].every(n => Number.isSafeInteger(n) && n > 0)
}

// 传统模式保留工具行，智能体模式用图库替换本插件的附件通知。跳过上下文压缩等替换事件。
function matchImage(event) {
  if (event.surfaceOp !== 'append') return null
  const tool = event.type === 'tool/result'
  const message = tool ? event.data.message : event.data
  const marker = tool ? event.data.meta : message.source
  if (marker?.kind !== kind || message?.isError || !Array.isArray(message?.content)) return null
  if (!message.content.some(isImage) && !originalFile(marker, message.content)) return null
  return { id: String(event.seq), role: 'start', ...(tool ? {} : { exclusive: true }) }
}

function ImagePreview({ node, loadImage, renderFactorySlot, readOriginal, t }) {
  const { images, original } = node.data
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState(null)
  useEffect(() => {
    if (!original) return
    const controller = new AbortController()
    let url
    loadOriginal(readOriginal, original, controller.signal).then(blob => {
      if (controller.signal.aborted) return
      url = URL.createObjectURL(blob)
      setLoaded({ original, url, attempt })
    }).catch(() => {
      if (!controller.signal.aborted) setLoaded({ original, attempt })
    })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [original, attempt, readOriginal])
  if (original) {
    if (loaded?.original !== original || loaded.attempt !== attempt) return createElement('span', { role: 'status' }, t('loadingOriginal'))
    if (!loaded.url) return createElement(Button, { variant: 'outline', onClick: () => setAttempt(n => n + 1) }, t('retryOriginal'))
    const image = images[0]?.attachment
    const dimensions = image?.originalDimensions ?? image
    const preview = { url: loaded.url, name: original.name, width: dimensions?.width, height: dimensions?.height }
    return renderFactorySlot('conversation.images.content', { images: [{ preview }], loadImage, align: 'start' })
  }
  return renderFactorySlot('conversation.images.content', {
    images, loadImage, align: 'start',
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
      const tool = event.type === 'tool/result'
      const message = tool ? event.data.message : event.data
      const original = originalFile(tool ? event.data.meta : message.source, message.content)
      const images = message.content.filter(isImage).map(({ attachment }) => ({ attachment }))
      return original ? { images, original } : { images }
    },
    update: context => context.state,
    buildViewNode({ key, id, start, state }) {
      if (!start || !state) return null
      return {
        key, id, kind, target: 'chat', anchorSeq: start.event.seq, location: start.location,
        visibility: 'visible', groupTree: 'turn', data: state,
      }
    },
  })
  ctx.slots.inject('conversation.chat.node', () => ctx.slots.register({
    name: 'conversation.chat.node', key: kind, locale,
    inject: sessionId => ({
      readOriginal: (path, offset, signal) => ctx.remote.workspaceFiles.readBytes(sessionId, { path }, { range: { offset } }, signal),
    }),
  }, ImagePreview))
}
