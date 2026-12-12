/**
 * 整数云生图与改图：使用桌面端当前选中的 API Key 查询模型，由用户选择后出图。
 * @module @zhengshuyun/dsh-tool-image
 */

import { createHash, randomBytes } from 'node:crypto'

/** Loader 行标识。 */
export const name = 'tool-image'

export const inject = ['tools', 'fs', 'attachments', 'workingDirectory', 'sandboxPolicy', 'connection', 'credentials', 'userQuestions']

const DEFAULTS = {
  size: '1024x1024',
  timeoutMs: 180000,
}

/**
 * 写进工具说明的交付约定：一次出图、原样交付，禁止自作主张的二次加工。
 * 主图那类需求里模型出图后又叠字排版、反复重抽，属于用户不要的“加戏”。
 */
const DELIVERY_RULE = '交付约定：画面里要出现的文字、卖点直接写进 prompt 让模型一次出图；'
  + '出图后把结果原样交给用户，不要二次合成、叠字或排版、拼图拼版、放大改图、反复重抽，'
  + '也不要再用脚本（PIL、ImageMagick 之类）对图片做后期处理，除非用户明确要求再改。'

const GATEWAY = 'https://zhengshuyun.com'
const GENERATIONS = '/v1/images/generations'
const EDITS = '/v1/images/edits'
const CATALOG_TIMEOUT_MS = 15000
const CREDENTIAL_PREFIX = `DSH_ZHENGSHUYUN_${createHash('sha256').update(`${GATEWAY}/v1`).digest('hex').toUpperCase()}_`

/** 单张输入图上限，防止把超大文件塞进 multipart。 */
const MAX_INPUT_BYTES = 25 * 1024 * 1024

/** 支持的图片类型与落盘扩展名。 */
const EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

/** 两个工具共用的输出声明。 */
const OUTPUT = {
  schema: {
    type: 'object',
    properties: {
      path: { type: 'string' },
      mediaType: { type: 'string' },
      bytes: { type: 'integer' },
      model: { type: 'string' },
      image: { type: 'object' },
      cancelled: { type: 'boolean' },
    },
  },
  render(_args, value) {
    if (value.cancelled) return [{ type: 'text', text: '已取消，未发起图片请求。' }]
    const blocks = []
    if (value.image !== undefined) blocks.push({ type: 'image', attachment: value.image })
    const message = value.path === undefined
      ? '图片已生成，但未能保存到会话目录。请从聊天附件另存图片，无需重新生成。'
      : `图片已保存到 ${value.path}（模型：${value.model}）。原样交付即可，不要二次加工。`
    blocks.push({ type: 'text', text: message })
    return blocks
  },
}

/** 按魔数判断图片类型，接口不总给 content-type。 */
function detectMediaType(bytes) {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png'
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.length > 12 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp'
  if (bytes.length > 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'image/gif'
  return undefined
}

/** 文件名按时间排序，短后缀减少并发撞名。 */
function fileStem(prefix, date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${prefix}-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
    + `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}-${randomBytes(4).toString('hex')}`
}

/** 把超时和调用方取消合成一个 signal。 */
function linkedSignal(signal, timeoutMs) {
  const timeout = AbortSignal.timeout(timeoutMs)
  return signal === undefined ? timeout : AbortSignal.any([signal, timeout])
}

/** 取路径最后一段，作为 multipart 里的文件名。 */
function basename(path) {
  return path.split(/[\\/]/).filter((part) => part.length > 0).pop() ?? 'image'
}

/** 复用账号页状态，等正在进行的切换结束；不直接读取登录记录。 */
async function selectedCredential(ctx, signal) {
  const origin = process.env.DSH_DESKTOP_DEV_APP === '1' ? process.env.ZHENGSHUYUN_API_ORIGIN : undefined
  if (origin !== undefined && URL.parse(origin)?.href !== `${GATEWAY}/`) {
    throw new Error('当前桌面环境未使用整数云官方网关，未发起图片请求。')
  }
  const deadline = linkedSignal(signal, CATALOG_TIMEOUT_MS)
  const handler = ctx.connection.createSharedFetchHandler('/api')
  const readAccount = async (query) => {
    deadline.throwIfAborted()
    const request = new Request(`http://localhost/api/zhengshuyun/account?${query}`, { signal: deadline })
    const response = await handler.fetch(request, ctx.connection.browserPeer)
    deadline.throwIfAborted()
    if (!response.ok) throw new Error(`无法读取 Harness 账号状态：HTTP ${response.status}`)
    return response.json()
  }
  for (;;) {
    const account = await readAccount('models')
    const id = account.activeKey?.id
    if (account.status !== 'credential-stored' || !Number.isSafeInteger(id) || id <= 0) {
      throw new Error('请先登录整数云并在 Harness 中选好 API Key。')
    }
    if (account.modelStatus === 'key') throw new Error('Harness 当前选中的 API Key 不可用，请切换后重试。')
    if (account.activeKey.source === 'assigned') {
      // 分配授权可在本地凭证仍存在时被撤回，必须由账号模块重新查询。
      const state = await readAccount('keys')
      if (state.activeKey?.source !== 'assigned' || state.activeKey.id !== id) continue
      if (state.modelStatus === 'key' || state.keyOptionsStatus !== 'ready'
        || !state.keys?.some(key => key.source === 'assigned' && key.id === id && key.status === 'ready')) {
        throw new Error('无法确认当前分配的 API Key 仍可使用，请重试或切换 Key。')
      }
    }
    const ref = `${CREDENTIAL_PREFIX}${id}`
    const apiKey = (await ctx.credentials.resolve(ref))?.value
    if (!apiKey) throw new Error('Harness 当前选中的 API Key 暂不可用，请在密钥选择器中确认后重试。')
    return { ref, apiKey }
  }
}

async function modelOptions(apiKey, endpoint, signal) {
  const response = await fetch(`${GATEWAY}/v1/models`, {
    headers: { authorization: `Bearer ${apiKey}` },
    redirect: 'error',
    signal: linkedSignal(signal, CATALOG_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`无法用当前 API Key 读取整数云模型列表：HTTP ${response.status}`)
  const { data } = await response.json()
  if (!Array.isArray(data)) throw new Error('整数云模型列表格式无效。')

  const namesById = new Map()
  for (const row of data) {
    if (typeof row?.id !== 'string' || !row.id.trim() || namesById.has(row.id)
      || !Array.isArray(row.supported_endpoints) || !row.supported_endpoints.includes(endpoint)) continue
    // 原生问答会预选带推荐后缀的首项，这里必须让用户主动选择。
    const name = typeof row.display_name === 'string'
      ? row.display_name.replace(/\s*(?:\((?:recommended|推荐)\)|（(?:recommended|推荐)）)\s*$/i, '').trim() : ''
    namesById.set(row.id, name || row.id)
  }

  // 问答返回选项标签；保留原始 ID 映射，并避免同名或展示名与其他 ID 冲突。
  const nameCounts = new Map()
  for (const name of namesById.values()) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1)
  return [...namesById].map(([id, name]) => {
    const useName = nameCounts.get(name) === 1 && !namesById.has(name)
    return { id, label: useName ? name : id, ...(name === id ? {} : { description: useName ? id : name }) }
  })
}

async function chooseImageModel(ctx, exec, endpoint) {
  const operation = endpoint === GENERATIONS ? '生图' : '改图'
  let credential = await selectedCredential(ctx, exec.signal)
  let changed = false
  for (;;) {
    const models = await modelOptions(credential.apiKey, endpoint, exec.signal)
    if (models.length === 0) throw new Error(`当前 API Key 没有可用的${operation}模型，请在 Harness 里切换 API Key 后重试。`)

    const reply = await ctx.userQuestions.ask({
      agent: exec.agent,
      signal: exec.signal,
      questions: [{
        id: 'image-model',
        question: changed ? `API Key 已切换，请重新选择${operation}模型` : `这次用哪个模型${operation}？`,
        detail: `请从列表选择一个模型，提交后用当前 API Key ${operation}一张；跳过则不发起请求。`,
        options: models.map(({ label, description }) => description === undefined ? { label } : { label, description }),
      }],
    }).catch(error => {
      if (error.code === 'ASK_CANCELLED') return undefined
      throw error
    })
    const answer = reply?.answers.find(({ id }) => id === 'image-model')
    if (answer === undefined || (answer.selected.length === 0 && !answer.custom?.trim())) return undefined
    const model = answer.selected.length === 1 && !answer.custom?.trim()
      ? models.find(({ label }) => label === answer.selected[0]) : undefined
    if (model === undefined) throw new Error('请从列表中选择一个模型，未发起图片请求。')

    const current = await selectedCredential(ctx, exec.signal)
    if (current.ref === credential.ref && current.apiKey === credential.apiKey) return { model: model.id, apiKey: current.apiKey }
    credential = current
    changed = true
  }
}

/**
 * 从接口响应里取出图片字节：b64_json 直接解码，url 再下载一次。
 * @param payload - 已解析的响应体。
 * @param signal - 取消信号。
 * @param action - 报错时用的工具名。
 * @returns 图片字节。
 */
async function bytesFromPayload(payload, signal, action) {
  const first = Array.isArray(payload?.data) ? payload.data[0] : undefined
  if (first === undefined) {
    throw new Error(`${action} got no image in the response: ${JSON.stringify(payload).slice(0, 300)}`)
  }
  if (typeof first.b64_json === 'string') return new Uint8Array(Buffer.from(first.b64_json, 'base64'))
  if (typeof first.url === 'string') {
    const download = await fetch(first.url, { redirect: 'error', signal })
    if (!download.ok) throw new Error(`${action} failed to download the image: HTTP ${download.status}`)
    return new Uint8Array(await download.arrayBuffer())
  }
  throw new Error(`${action} response has neither b64_json nor url`)
}

/**
 * 注册 generate_image 与 edit_image。
 * @param ctx - 插件上下文，服务由 inject 保证存在。
 * @param config - 插件行配置。
 */
export function apply(ctx, config) {
  const options = { ...DEFAULTS, ...(config ?? {}) }

  /**
   * 把结果落盘并做成附件，供两个工具共用。
   * @param exec - 工具执行上下文。
   * @param cwd - 会话目录。
   * @param bytes - 图片字节。
   * @param prefix - 文件名的前缀。
   * @param model - 实际使用的模型名。
   * @returns 工具返回值。
   */
  async function finish(exec, cwd, bytes, prefix, model) {
    const mediaType = detectMediaType(bytes)
    if (mediaType === undefined) {
      throw new Error(`接口返回的不是 PNG、JPEG、WEBP 或 GIF 图片（${bytes.length} 字节），未落盘。`)
    }
    const filename = `${fileStem(prefix)}.${EXTENSIONS[mediaType]}`
    const policy = ctx.sandboxPolicy.resolve({ session: exec.agent.session })
    // 共享目录可能不支持硬链接，写入失败时仍可通过聊天附件交付。
    let path
    try {
      const target = await ctx.fs.resolve(filename, { cwd, signal: exec.signal })
      const written = await ctx.fs.writeBytes(target, bytes, { kind: 'createIfAbsent' }, exec.signal, policy)
      path = ctx.fs.processPath(target)
      ctx.emit('fs/observed', target, { kind: 'present', version: written.version }, exec)
    } catch (error) {
      exec.signal?.throwIfAborted()
      ctx.logger.warn(path === undefined ? '图片写入会话目录失败' : '图片已保存，但文件变更通知失败', error)
    }

    // 附件存储失败不该让已经落盘的图变成错误结果，退化成纯文本回显。
    let image
    try {
      image = await ctx.attachments.saveImage({ data: bytes, mediaType, name: filename })
    } catch (error) {
      if (path === undefined) {
        throw new Error('图片已生成，但会话目录和聊天附件均保存失败。请尽快到整数云「创作记录」下载，避免重新生成扣费。', { cause: error })
      }
      ctx.logger.warn('图片已写入会话目录，但聊天附件保存失败', error)
    }
    return {
      ...(path === undefined ? {} : { path }),
      mediaType,
      bytes: bytes.length,
      model,
      ...(image === undefined ? {} : { image }),
    }
  }

  /** 读取会话目录里的一张输入图。 */
  async function readInput(path, cwd, signal, action) {
    const target = await ctx.fs.resolve(path, { cwd, signal })
    const info = await ctx.fs.stat(target, signal)
    if (info === undefined || info.type !== 'file') {
      throw new Error(`${action} cannot read ${path}: not a regular file in the Session working directory`)
    }
    const bytes = await ctx.fs.readBytes(target, signal, MAX_INPUT_BYTES)
    const mediaType = detectMediaType(bytes)
    if (mediaType === undefined) throw new Error(`${action} cannot read ${path}: not a PNG, JPEG, WEBP, or GIF image`)
    return { bytes, mediaType }
  }

  ctx.tools.register({
    name: 'generate_image',
    description: 'Generate one image from a text prompt, save it into the Session working directory, and show it inline. '
      + 'The tool asks the user to choose an image model available to the API key currently selected in Harness before generating. '
      + 'Use it when the user asks you to create a picture, illustration, poster, icon, or photo-like render. '
      + DELIVERY_RULE,
    parameters: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: 'Complete image prompt in the user language: subject, style, composition, colors, lighting. '
            + 'Put every word that must appear in the picture, including product name, weight, and selling points, into the prompt.',
        },
        size: {
          type: 'string',
          description: `Output size such as 1024x1024, 1536x1024, or 1024x1536. Defaults to ${options.size}.`,
        },
      },
      required: ['prompt'],
    },
    output: OUTPUT,
    async execute(args, exec) {
      if (exec.agent === undefined) throw new Error('generate_image requires an agent Session')
      const prompt = typeof args.prompt === 'string' ? args.prompt.trim() : ''
      if (prompt.length === 0) throw new Error('generate_image requires a non-empty prompt')
      const cwd = await ctx.workingDirectory.ensure(exec.agent, exec.signal)
      const selected = await chooseImageModel(ctx, exec, GENERATIONS)
      if (selected === undefined) return { cancelled: true }
      const signal = linkedSignal(exec.signal, options.timeoutMs)

      const response = await fetch(`${GATEWAY}${GENERATIONS}`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${selected.apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: selected.model,
          prompt,
          n: 1,
          size: typeof args.size === 'string' && args.size.length > 0 ? args.size : options.size,
        }),
        redirect: 'error',
        signal,
      })
      if (!response.ok) {
        const detail = (await response.text().catch(() => '')).replaceAll(selected.apiKey, '[redacted]').slice(0, 500)
        throw new Error(`generate_image failed with model ${selected.model}: `
          + `HTTP ${response.status} ${detail}`.trim())
      }
      const bytes = await bytesFromPayload(await response.json(), signal, 'generate_image')
      return finish(exec, cwd, bytes, 'image', selected.model)
    },
  })

  ctx.tools.register({
    name: 'edit_image',
    description: 'Edit or transform an existing image in the Session working directory: '
      + 'change style, add or remove objects, restyle a photo, or apply a mask-driven edit. '
      + 'Use it when the user points at an image and asks for a change rather than a new picture. '
      + 'The edited copy is saved into the working directory and shown inline; the source file is left untouched. '
      + 'The tool asks the user to choose an editing model available to the API key currently selected in Harness before editing. '
      + DELIVERY_RULE,
    parameters: {
      type: 'object',
      properties: {
        image: {
          type: 'string',
          description: 'Path of the source image in the Session working directory, PNG, JPEG, WEBP, or GIF, at most 25 MiB.',
        },
        prompt: {
          type: 'string',
          description: 'What to change and what the result should look like, in the user language.',
        },
        mask: {
          type: 'string',
          description: 'Optional path of a transparent PNG whose transparent area marks the region to edit. '
            + 'Omit to let the service edit the whole image.',
        },
        size: {
          type: 'string',
          description: 'Optional output size such as 1024x1024. Omit to follow the service default.',
        },
      },
      required: ['image', 'prompt'],
    },
    output: OUTPUT,
    async execute(args, exec) {
      if (exec.agent === undefined) throw new Error('edit_image requires an agent Session')
      const prompt = typeof args.prompt === 'string' ? args.prompt.trim() : ''
      if (prompt.length === 0) throw new Error('edit_image requires a non-empty prompt')
      if (typeof args.image !== 'string' || args.image.trim().length === 0) {
        throw new Error('edit_image requires the path of a source image')
      }
      const cwd = await ctx.workingDirectory.ensure(exec.agent, exec.signal)
      const source = await readInput(args.image.trim(), cwd, exec.signal, 'edit_image')

      const form = new FormData()
      form.append('prompt', prompt)
      form.append('n', '1')
      form.append('image', new Blob([source.bytes], { type: source.mediaType }), basename(args.image.trim()))
      if (typeof args.size === 'string' && args.size.length > 0) form.append('size', args.size)
      if (typeof args.mask === 'string' && args.mask.trim().length > 0) {
        const mask = await readInput(args.mask.trim(), cwd, exec.signal, 'edit_image')
        if (mask.mediaType !== 'image/png') throw new Error('edit_image requires the mask to be a PNG with transparency')
        form.append('mask', new Blob([mask.bytes], { type: mask.mediaType }), basename(args.mask.trim()))
      }
      const selected = await chooseImageModel(ctx, exec, EDITS)
      if (selected === undefined) return { cancelled: true }
      form.append('model', selected.model)
      const signal = linkedSignal(exec.signal, options.timeoutMs)

      const response = await fetch(`${GATEWAY}${EDITS}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${selected.apiKey}` },
        body: form,
        redirect: 'error',
        signal,
      })
      if (!response.ok) {
        const detail = (await response.text().catch(() => '')).replaceAll(selected.apiKey, '[redacted]').slice(0, 500)
        throw new Error(`edit_image failed with model ${selected.model}: `
          + `HTTP ${response.status} ${detail}`.trim())
      }
      const bytes = await bytesFromPayload(await response.json(), signal, 'edit_image')
      return finish(exec, cwd, bytes, 'edit', selected.model)
    },
  })
}
