/**
 * 整数云生图与改图：使用当前 API Key 查询模型，倒计时结束后默认使用首个可用模型。
 * @module @zhengshuyun/dsh-image
 */

import { createHash, randomBytes } from 'node:crypto'
import { createUserMessage, HarnessError } from '@deepseek-ai/dsh-llm'
import { GATEWAY, HISTORY, linkedSignal, requestImage } from './image-request.js'

/** Loader 行标识。 */
export const name = 'dsh-image'

export const inject = ['tools', 'agents', 'fs', 'attachments', 'workingDirectory', 'sandboxPolicy', 'connection', 'credentials', 'userQuestions']

const DEFAULTS = {
  size: '1024x1024',
  timeoutMs: 600000,
}
const IMAGE_KIND = 'zhengshuyun-image'

/**
 * 写进工具说明的交付约定：一次出图、原样交付，禁止自作主张的二次加工。
 * 主图那类需求里模型出图后又叠字排版、反复重抽，属于用户不要的“加戏”。
 */
const DELIVERY_RULE = '交付约定：画面里要出现的文字、卖点直接写进 prompt 让模型一次出图；'
  + '出图后把结果原样交给用户，不要二次合成、叠字或排版、拼图拼版、放大改图、反复重抽，'
  + '也不要再用脚本（PIL、ImageMagick 之类）对图片做后期处理，除非用户明确要求再改。'

const MODEL_QUESTION_ID = 'zhengshuyun-image-model'
const MODEL_CHOICE_SECONDS = 10
const MODEL_CHOICE = `Each call creates one image. Request only as many as the user asked for. Compatible calls in this turn share the user's model choice, defaulting to the first model after ${MODEL_CHOICE_SECONDS} seconds of inactivity. `
  + 'If you receive a jobId, the image is being created in the background. Track that job with job_output. Never submit another request to retrieve its result. '
  + 'If cancelled, stop all image generation and editing until the next user message. Answer any "reply" in text. '

const CATALOG_TTL_MS = 600000
const REFRESH = '刷新模型列表'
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

function cancelledContent(reply) {
  const text = '用户已取消本批图片请求。请用文字回复，等用户发来下一条消息后再生图或改图，不要重试或改用其他方式出图。'
  return [{ type: 'text', text: reply === undefined ? text : `${text}\n\n用户原话：\n${reply}` }]
}

function deliveryText(value) {
  return value.path === undefined
    ? '图片已生成，但未能保存到会话目录。请从聊天附件另存图片，无需重新生成。'
    : `图片已保存到 ${value.path}（模型：${value.model}）。原样交付即可，不要二次加工。`
}

/** 两个工具共用的输出声明。 */
const OUTPUT = {
  schema: {
    type: 'object',
    properties: {
      jobId: { type: 'string', description: 'Background job id. Use job_output to check this job without generating again.' },
      path: { type: 'string' },
      mediaType: { type: 'string' },
      bytes: { type: 'integer' },
      model: { type: 'string' },
      image: { type: 'object' },
      cancelled: { type: 'boolean' },
      reply: { type: 'string' },
    },
  },
  presentationMeta(_args, value) {
    return value.image ? { kind: IMAGE_KIND } : null
  },
  render(_args, value) {
    if (value.cancelled) return cancelledContent(value.reply)
    if (value.jobId) return [{ type: 'text', text: `图片已转入后台任务 ${value.jobId}，完成后会通知当前会话。请勿重复提交。` }]
    const blocks = []
    if (value.image !== undefined) blocks.push({ type: 'image', attachment: value.image })
    blocks.push({ type: 'text', text: deliveryText(value) })
    return blocks
  },
}

// 后台任务的通知只支持文本。附件通过所属智能体的收件箱交给会话，由任务控制器负责唤醒。
async function runImageJob(ctx, agent, generate, signal) {
  let value
  try {
    value = await generate(signal)
  } catch (error) {
    return { status: signal.aborted ? 'killed' : 'failed', result: error.message }
  }
  // 附件入库期间也可能收到停止请求或会话已被关闭。
  if (signal.aborted) {
    const result = value.path ? `图片已保存到 ${value.path}。` : `请从[整数云创作记录](${HISTORY})下载已生成的图片。`
    return { status: 'killed', result }
  }
  if (value.image) {
    try {
      agent.inject(createUserMessage({
        source: { kind: IMAGE_KIND, form: 'notice', summary: value.image.name ?? '整数云 AI 图片' },
        content: [{ type: 'image', attachment: value.image }],
      }))
    } catch (error) {
      ctx.logger.warn('图片已生成，但未能将预览发送到会话', error)
      if (!value.path) {
        return { status: 'failed', result: `图片已生成但未能交付，请从[整数云创作记录](${HISTORY})下载，不要重复生成。` }
      }
    }
  }
  return { status: 'completed', result: deliveryText(value) }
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

/** 取路径最后一段，作为 multipart 里的文件名。 */
function basename(path) {
  return path.split(/[\\/]/).filter((part) => part.length > 0).pop() ?? 'image'
}

/** 复用账号页状态，等正在进行的切换结束；不直接读取登录记录。 */
async function selectedCredential(ctx, cache, signal) {
  const origin = process.env.DSH_DESKTOP_DEV_APP === '1' ? process.env.ZHENGSHUYUN_API_ORIGIN : undefined
  if (origin !== undefined && URL.parse(origin)?.href !== `${GATEWAY}/`) {
    throw new Error('当前桌面环境未使用整数云官方网关，未发起图片请求。')
  }
  const deadline = linkedSignal(signal, CATALOG_TIMEOUT_MS)
  const handler = ctx.connection.createSharedFetchHandler('/api')
  const readAccount = async (query) => {
    deadline.throwIfAborted()
    const request = new Request(`http://localhost/api/zhengshuyun/account?${query}`, { signal: deadline })
    const response = await handler.fetch(request, ctx.connection.browserPeer).catch(error => {
      signal?.throwIfAborted()
      throw new Error('无法读取 Harness 账号状态，请检查登录状态后重试。', { cause: error })
    })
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
    const ref = `${CREDENTIAL_PREFIX}${id}`
    function invalidateKey() {
      for (const [key, entry] of cache) {
        if (entry.ref === ref) cache.delete(key)
      }
    }
    if (account.modelStatus === 'key') {
      invalidateKey()
      throw new Error('Harness 当前选中的 API Key 不可用，请切换后重试。')
    }
    if (account.activeKey.source === 'assigned') {
      // 分配授权可在本地凭证仍存在时被撤回，必须由账号模块重新查询。
      const state = await readAccount('keys')
      if (state.activeKey?.source !== 'assigned' || state.activeKey.id !== id) continue
      if (state.modelStatus === 'key' || state.keyOptionsStatus !== 'ready'
        || !state.keys?.some(key => key.source === 'assigned' && key.id === id && key.status === 'ready')) {
        invalidateKey()
        throw new Error('无法确认当前分配的 API Key 仍可使用，请重试或切换 Key。')
      }
    }
    const apiKey = (await ctx.credentials.resolve(ref))?.value
    if (!apiKey) {
      invalidateKey()
      throw new Error('Harness 当前选中的 API Key 暂不可用，请在密钥选择器中确认后重试。')
    }
    const fingerprint = createHash('sha256').update(apiKey).digest('hex')
    return { ref, apiKey, fingerprint }
  }
}

async function fetchCatalog(apiKey) {
  const response = await fetch(`${GATEWAY}/v1/models`, {
    headers: { authorization: `Bearer ${apiKey}` },
    redirect: 'error',
    signal: AbortSignal.timeout(CATALOG_TIMEOUT_MS),
  }).catch(error => {
    throw new Error('读取整数云模型列表失败，请检查网络后重试。', { cause: error })
  })
  if (!response.ok) throw new Error(`无法用当前 API Key 读取整数云模型列表：HTTP ${response.status}`)
  const data = (await response.json().catch(error => {
    throw new Error('整数云模型列表格式无效。', { cause: error })
  }))?.data
  if (!Array.isArray(data)) throw new Error('整数云模型列表格式无效。')
  return data
}

// 同一把 Key 的并发调用共享查询，单个会话取消只结束自己的等待。
async function readCatalog(cache, credential, refresh, signal) {
  signal?.throwIfAborted()
  const { apiKey, fingerprint } = credential
  const now = Date.now()
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(key)
  }
  let entry = cache.get(fingerprint)
  if (!entry || (refresh && !entry.pending)) {
    entry = { ref: credential.ref, expiresAt: Infinity }
    cache.set(fingerprint, entry)
    entry.pending = fetchCatalog(apiKey).then(data => {
      entry.data = data
      entry.expiresAt = Date.now() + CATALOG_TTL_MS
      delete entry.pending
      return data
    }, error => {
      if (cache.get(fingerprint) === entry) cache.delete(fingerprint)
      throw error
    })
  }
  if (!entry.pending) return entry.data
  if (!signal) return entry.pending
  let cancel
  const cancelled = new Promise((_, reject) => {
    cancel = () => reject(signal.reason)
    signal.addEventListener('abort', cancel, { once: true })
  })
  try {
    return await Promise.race([entry.pending, cancelled])
  } finally {
    signal.removeEventListener('abort', cancel)
  }
}

function modelOptions(data, endpoint, masked) {
  const models = new Map()
  const asyncEndpoint = endpoint + '/async'
  for (const row of data) {
    if (typeof row?.id !== 'string' || !row.id.trim() || models.has(row.id)
      || !Array.isArray(row.supported_endpoints)) continue
    // 遮罩不能交给不支持它的异步渠道，也不能静默丢弃。
    let route = endpoint
    if (!masked && row.supported_endpoints.includes(asyncEndpoint)) route = asyncEndpoint
    else if (!row.supported_endpoints.includes(endpoint)) continue
    // 原生问答会去掉推荐后缀，选项标签要与返回值一致。
    const name = typeof row.display_name === 'string'
      ? row.display_name.replace(/\s*(?:\((?:recommended|推荐)\)|（(?:recommended|推荐)）)\s*$/i, '').trim() : ''
    models.set(row.id, { id: row.id, name: name || row.id, endpoint: route })
  }

  // 问答返回选项标签；保留原始 ID 映射，并避免同名或展示名与其他 ID 冲突。
  const nameCounts = new Map()
  for (const { name } of models.values()) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1)
  return [...models.values()].map(({ id, name, endpoint }) => {
    const useName = nameCounts.get(name) === 1 && !models.has(name) && name !== REFRESH
    const label = useName ? name : id
    const option = { label }
    if (name !== id) option.description = useName ? id : name
    return { id, endpoint, option }
  })
}

async function resolveImageModel(ctx, exec, cache, previous, endpoint, masked) {
  const operation = endpoint === GENERATIONS ? '生图' : '改图'
  let credential = await selectedCredential(ctx, cache, exec.signal)
  let changed = false
  let refresh = false
  for (;;) {
    const data = await readCatalog(cache, credential, refresh, exec.signal)
    const models = modelOptions(data, endpoint, masked)
    if (models.length === 0) {
      cache.delete(credential.fingerprint)
      if (masked) throw new Error('遮罩编辑需要同步接口，请切换 API Key 或移除遮罩。')
      throw new Error(`当前 API Key 没有可用的${operation}模型，请在 Harness 里切换 API Key 后重试。`)
    }
    // 只记住模型 ID 和密钥标识，每张图仍按当前凭据和操作匹配可用接口。
    if (previous?.ref === credential.ref && previous.fingerprint === credential.fingerprint) {
      const model = models.find(item => item.id === previous.id)
      if (model) return { model, credential }
    }
    previous = undefined
    const choices = models.map(model => model.option)
    let refreshLabel = REFRESH
    while (choices.some(option => option.label === refreshLabel)) refreshLabel += ' ↻'
    choices.push({ label: refreshLabel, description: '重新获取当前密钥可用的模型，不生成图片。' })
    const answer = await ctx.userQuestions.ask({
      agent: exec.agent,
      signal: exec.signal,
      timeoutMs: MODEL_CHOICE_SECONDS * 1000,
      questions: [{
        id: MODEL_QUESTION_ID,
        question: changed ? 'API Key 已切换，请重新选择图片模型' : '选择图片模型，开始创作',
        detail: `本轮图片共用所选模型。未操作时，${MODEL_CHOICE_SECONDS} 秒后自动使用第一个模型出图。`,
        options: choices,
      }],
    }).then(reply => reply.answers.find(({ id }) => id === MODEL_QUESTION_ID), error => {
      if (error.code === 'ASK_TIMED_OUT') return { selected: [models[0].option.label] }
      if (error.code === 'ASK_CANCELLED') return undefined
      throw error
    })
    if (answer?.custom?.trim()) return { cancelled: true, reply: answer.custom }
    if (answer === undefined || answer.selected.length === 0) return { cancelled: true }
    if (answer.selected.length !== 1) throw new Error('请从列表中选择一个模型，未发起图片请求。')
    const [label] = answer.selected
    const current = await selectedCredential(ctx, cache, exec.signal)
    changed = current.ref !== credential.ref || current.apiKey !== credential.apiKey
    refresh = label === refreshLabel
    if (changed || refresh) {
      credential = current
      continue
    }
    const model = models.find(item => item.option.label === label)
    if (!model) throw new Error('请从列表中选择一个模型，未发起图片请求。')
    return { model, credential: current }
  }
}

/**
 * 注册 generate_image 与 edit_image。
 * @param ctx - 插件上下文，服务由 inject 保证存在。
 * @param config - 插件行配置。
 */
export function apply(ctx, config) {
  const options = { ...DEFAULTS, ...(config ?? {}) }
  const catalogCache = new Map()
  const decisions = new WeakMap()

  // 后台任务通知也会唤醒助手，只有用户的新消息可以重新开放图片工具。
  ctx.on('agent/inbox/claimed', ({ agent, message }) => {
    if (message.source.kind === 'user') decisions.delete(agent)
  }, { global: true })

  // 图片工具串行执行，只有同一轮的调用可以复用选择。
  async function chooseImageModel(exec, endpoint, masked = false) {
    const { agent } = exec
    const { openTurnStartSeq: turn, lastStepBoundary } = ctx.agents.turnBoundaryOf(agent.session)
    const previous = decisions.get(agent)
    const selection = turn !== null && previous?.turn === turn ? previous : undefined
    const choice = await resolveImageModel(ctx, exec, catalogCache, selection, endpoint, masked)
    if (choice.cancelled) {
      decisions.set(agent, { cancelled: true, step: lastStepBoundary?.seq })
      // 智能模式的脚本可能忽略返回值，取消或改口只向助手转交一次。
      if (exec.parent !== undefined) {
        exec.deferContext(createUserMessage({ source: { kind: 'ptc-mode' }, content: cancelledContent(choice.reply) }))
      }
      return choice
    }
    const { model, credential: { ref, fingerprint, apiKey } } = choice
    decisions.set(agent, { turn, id: model.id, ref, fingerprint })
    return { model: model.id, endpoint: model.endpoint, apiKey, invalidate: () => catalogCache.delete(fingerprint) }
  }

  /**
   * 把结果落盘并做成附件，供两个工具共用。
   * @param exec - 工具执行上下文。
   * @param cwd - 会话目录。
   * @param bytes - 图片字节。
   * @param prefix - 文件名的前缀。
   * @param model - 实际使用的模型名。
   * @param signal - 当前工具或后台任务的取消信号。
   * @returns 工具返回值。
   */
  async function finish(exec, cwd, bytes, prefix, model, signal) {
    const mediaType = detectMediaType(bytes)
    if (mediaType === undefined) {
      throw new Error(`接口返回的不是 PNG、JPEG、WEBP 或 GIF 图片（${bytes.length} 字节），未落盘。`)
    }
    const filename = `${fileStem(prefix)}.${EXTENSIONS[mediaType]}`
    const policy = ctx.sandboxPolicy.resolve({ session: exec.agent.session })
    // 共享目录可能不支持硬链接，写入失败时仍可通过聊天附件交付。
    let path
    try {
      const target = await ctx.fs.resolve(filename, { cwd, signal })
      const written = await ctx.fs.writeBytes(target, bytes, { kind: 'createIfAbsent' }, signal, policy)
      path = ctx.fs.processPath(target)
      ctx.emit('fs/observed', target, { kind: 'present', version: written.version }, exec)
    } catch (error) {
      signal.throwIfAborted()
      ctx.logger.warn(path === undefined ? '图片写入会话目录失败' : '图片已保存，但文件变更通知失败', error)
    }

    // 附件存储失败不该让已经落盘的图变成错误结果，退化成纯文本回显。
    let image
    try {
      image = await ctx.attachments.saveImage({ data: bytes, mediaType, name: filename })
    } catch (error) {
      if (path === undefined) {
        throw new Error('图片已生成，但会话目录和聊天附件均保存失败。', { cause: error })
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

  // 智能模式选定模型后由会话任务接管，run_code 结束不会中断查单和保存。
  function submit(exec, cwd, selected, body, prefix) {
    const generate = signal => requestImage(selected, body, signal, options.timeoutMs,
      bytes => finish(exec, cwd, bytes, prefix, selected.model, signal))
    if (exec.parent === undefined) return generate(exec.signal)
    exec.signal.throwIfAborted()
    const jobs = ctx.get('jobs')
    if (!jobs) throw new HarnessError('当前会话不支持后台任务，未提交图片请求。请切换到标准模式。', 'TOOL_CONTEXT_UNAVAILABLE')
    const jobId = jobs.start({
      kind: 'image',
      label: prefix === 'edit' ? '整数云改图' : '整数云生图',
      owner: exec.agent.id,
      toolCall: { callId: exec.callId, rootCallId: exec.rootCallId },
      run() {
        const controller = new AbortController()
        return {
          // 任务记录在结束后仍会保留取消方法，不让它持有请求体和凭据。
          cancel: controller.abort.bind(controller),
          done: runImageJob(ctx, exec.agent, generate, controller.signal),
        }
      },
    })
    return { jobId }
  }

  /** 读取会话目录里的一张输入图。 */
  async function readInput(path, cwd, signal) {
    const target = await ctx.fs.resolve(path, { cwd, signal })
    const info = await ctx.fs.stat(target, signal)
    if (info === undefined || info.type !== 'file') {
      throw new Error(`无法读取图片，请确认会话目录中存在文件 ${path}。`)
    }
    if (info.size > MAX_INPUT_BYTES) throw new Error('单张图片不能超过 25 MiB。')
    const bytes = await ctx.fs.readBytes(target, signal, MAX_INPUT_BYTES)
    const mediaType = detectMediaType(bytes)
    if (mediaType === undefined) throw new Error(`无法读取 ${path}，仅支持 PNG、JPEG、WEBP 或 GIF 图片。`)
    return { bytes, mediaType }
  }

  const generateImage = {
    name: 'generate_image',
    description: 'Generate one image from a text prompt, save it into the Session working directory, and show it inline. '
      + 'Use it when the user asks you to create a picture, illustration, poster, icon, or photo-like render. '
      + MODEL_CHOICE + DELIVERY_RULE,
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
      if (exec.agent === undefined) throw new Error('请在对话中使用图片工具。')
      if (decisions.get(exec.agent)?.cancelled) return { cancelled: true }
      const prompt = typeof args.prompt === 'string' ? args.prompt.trim() : ''
      if (prompt.length === 0) throw new Error('请提供图片提示词。')
      const cwd = await ctx.workingDirectory.ensure(exec.agent, exec.signal)
      const selected = await chooseImageModel(exec, GENERATIONS)
      if (selected.cancelled) return selected
      const body = JSON.stringify({
        model: selected.model,
        prompt,
        n: 1,
        size: typeof args.size === 'string' && args.size.length > 0 ? args.size : options.size,
      })
      return submit(exec, cwd, selected, body, 'image')
    },
  }

  const editImage = {
    name: 'edit_image',
    description: 'Edit or transform an existing image in the Session working directory: '
      + 'change style, add or remove objects, restyle a photo, or apply a mask-driven edit. '
      + 'Use it when the user points at an image and asks for a change rather than a new picture. '
      + 'The edited copy is saved into the working directory and shown inline; the source file is left untouched. '
      + MODEL_CHOICE + DELIVERY_RULE,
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
      if (exec.agent === undefined) throw new Error('请在对话中使用图片工具。')
      if (decisions.get(exec.agent)?.cancelled) return { cancelled: true }
      const prompt = typeof args.prompt === 'string' ? args.prompt.trim() : ''
      if (prompt.length === 0) throw new Error('请提供图片提示词。')
      if (typeof args.image !== 'string' || args.image.trim().length === 0) {
        throw new Error('请提供要编辑的原图路径。')
      }
      const cwd = await ctx.workingDirectory.ensure(exec.agent, exec.signal)
      const source = await readInput(args.image.trim(), cwd, exec.signal)

      const form = new FormData()
      form.append('prompt', prompt)
      form.append('n', '1')
      form.append('image', new Blob([source.bytes], { type: source.mediaType }), basename(args.image.trim()))
      if (typeof args.size === 'string' && args.size.length > 0) form.append('size', args.size)
      if (typeof args.mask === 'string' && args.mask.trim().length > 0) {
        const mask = await readInput(args.mask.trim(), cwd, exec.signal)
        if (mask.mediaType !== 'image/png') throw new Error('遮罩需要使用带透明区域的 PNG 图片。')
        form.append('mask', new Blob([mask.bytes], { type: mask.mediaType }), basename(args.mask.trim()))
      }
      const selected = await chooseImageModel(exec, EDITS, form.has('mask'))
      if (selected.cancelled) return selected
      form.append('model', selected.model)
      return submit(exec, cwd, selected, form, 'edit')
    },
  }

  // 当前步骤已排队的调用仍可正常返回取消结果，从下一步起不再向模型提供图片工具。
  const imageTools = [generateImage, editImage]
  function toolsFor(agent) {
    const decision = decisions.get(agent)
    if (!decision?.cancelled) return imageTools
    const step = ctx.agents.turnBoundaryOf(agent.session).lastStepBoundary
    return step?.kind === 'start' && step.seq === decision.step ? imageTools : []
  }
  ctx.tools.include({
    getAll: toolsFor,
    get: (name, agent) => toolsFor(agent).find(tool => tool.name === name),
  })
}
