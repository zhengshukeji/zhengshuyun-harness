/** 会话图库读取文件附件时保留原图的编码、尺寸和元数据。 */
/**
 * @param marker - 插件的工具结果标记或后台通知来源。
 * @param content - 当前消息的附件和文字。
 * @returns 图库要读取的原始文件，未单独存储时沿用原生图片加载器。
 */
export function originalFile(marker, content) {
  const file = content.find(part => part.type === 'file')?.attachment
  if (!file || !Number.isSafeInteger(file.bytes) || file.bytes <= 0 || typeof file.name !== 'string'
    || typeof marker.originalPath !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(file.attachmentId)
    || !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(marker.mediaType)) return
  return { ...file, path: marker.originalPath, mediaType: marker.mediaType }
}

/**
 * @param read - 按字节偏移读取当前会话的原图，浏览器收到的分段为 Blob。
 * @param file - 原始文件引用、路径和媒体类型。
 * @param signal - 图库卸载时取消读取。
 * @returns 供查看、拖动与另存共用的原始图片。
 */
export async function loadOriginal(read, file, signal) {
  const chunks = []
  let offset = 0
  while (offset < file.bytes) {
    signal.throwIfAborted()
    const result = await read(file.path, offset, signal)
    if (!result.ok) throw new Error('无法读取原图')
    const { data, bytes, eof, offset: position } = result.value
    if (position !== offset || (bytes !== undefined && bytes !== file.bytes) || !data.size) throw new Error('原图大小不符')
    chunks.push(data)
    offset += data.size
    if (eof) break
  }
  if (offset !== file.bytes) throw new Error('原图大小不符')
  const blob = new Blob(chunks, { type: file.mediaType })
  if (globalThis.crypto?.subtle) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))
    const digest = Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('')
    if ('sha256:' + digest !== file.attachmentId) throw new Error('原图内容不符')
  }
  return blob
}
