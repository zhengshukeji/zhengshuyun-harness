/**
 * 生图插件离线验证：用本地 mock 替代整数云网关与 Harness 账号通道，
 * 覆盖生图/改图两条链路以及取消、密钥不可用、上游失败、输入非法等分支。
 *
 * 运行：node check.mjs
 */
import { strict as assert } from 'node:assert'
import { createServer } from 'node:http'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { Context } from '../../vendor/cordis/lib/index.js'
import LocalAttachmentStore from '../../packages/attachment/attachment-local/lib/index.js'
import { loadOriginal, originalFile } from './original-file.js'
import { readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])

const requests = []
const orders = new Map()
let taskReads = 0
let rejectModel = false
let stopWaiting
const server = createServer((request, response) => {
  const chunks = []
  request.on('data', (chunk) => chunks.push(chunk))
  request.on('end', () => {
    const body = Buffer.concat(chunks)
    const boundary = request.headers['content-type']?.split('boundary=')[1]
    requests.push({
      method: request.method,
      url: request.url,
      type: request.headers['content-type'],
      auth: request.headers.authorization,
      length: body.length,
      idempotency: request.headers['idempotency-key'],
      // 重发 multipart 时随机边界会改变，按字节对比其余内容。
      body: boundary ? body.toString('latin1').replaceAll(boundary, '<boundary>') : body.toString(),
    })
    const send = (status, payload) => {
      response.writeHead(status, { 'content-type': 'application/json' })
      response.end(JSON.stringify(payload))
    }
    if (request.url === '/v1/models') {
      send(200, {
        data: [
          { id: 'gpt-image-2.6', supported_endpoints: ['/v1/images/generations'] },
          { id: 'qwen-image-3.0', supported_endpoints: ['/v1/images/generations', '/v1/images/edits'] },
          { id: 'async-only', supported_endpoints: ['/v1/images/generations/async'] },
          { id: 'both', supported_endpoints: ['/v1/images/generations', '/v1/images/generations/async', '/v1/images/edits', '/v1/images/edits/async'] },
          { id: 'deepseek-v4.1-flash', supported_endpoints: ['/v1/chat/completions'] },
          { id: 'dup-a', display_name: '同一个名字', supported_endpoints: ['/v1/images/edits'] },
          { id: 'dup-b', display_name: '同一个名字', supported_endpoints: ['/v1/images/edits'] },
        ],
      })
      return
    }
    if (request.url === '/v1/images/generations/async' || request.url === '/v1/images/edits/async') {
      const key = request.headers['idempotency-key']
      const prompt = request.url.includes('edits') ? '改图' : JSON.parse(body).prompt
      if (prompt === '拒绝重试') {
        response.setHeader('x-should-retry', 'false')
        response.setHeader('x-request-id', 'req-denied')
        return send(503, { error: { message: '待核对' } })
      }
      if (!orders.has(key)) {
        orders.set(key, prompt)
        // 平台已受理，但在客户端收到任务号前断网。
        if (prompt === '断网') {
          activeKey = 'route-key'
          return request.socket.destroy()
        }
        if (prompt === '改图') return request.socket.destroy()
        if (prompt === '停止等待') stopWaiting.abort()
      }
      const task = { task_id: 'imgtask_1', status: 'processing' }
      if (prompt === '待核对') return send(200, { ...task, status: 'indeterminate' })
      if (prompt === '失败') return send(200, { ...task, status: 'failed', error: { message: '模型拒绝生成' } })
      if (prompt === '改图') return send(200, { ...task, status: 'completed', result: { data: [{ url: base + '/image.png' }] } })
      return send(202, task)
    }
    if (request.url === '/v1/images/tasks/imgtask_1') {
      taskReads++
      if (taskReads === 1) return send(503, {})
      const url = base + (taskReads === 2 ? '/expired.png' : '/image.png')
      return send(200, { status: 'completed', task_id: 'imgtask_1', result: { data: [{ url }] } })
    }
    if (request.url === '/expired.png') return send(403, {})
    if (request.url === '/v1/images/generations') {
      if (JSON.parse(body).prompt === '下载失败') return send(200, { data: [{ url: base + '/missing.png' }] })
      if (rejectModel) return send(403, { error: { message: '模型无权限' } })
      if (!['Bearer good-key', 'Bearer route-key'].includes(request.headers.authorization)) {
        send(401, { error: { message: 'bad key' } })
        return
      }
      const payload = JSON.parse(body.toString('utf8'))
      if (payload.size === 'jpeg-mode') {
        send(200, { data: [{ b64_json: JPEG.toString('base64') }] })
        return
      }
      if (payload.size === 'text-mode') {
        send(200, { data: [{ b64_json: Buffer.from('not an image').toString('base64') }] })
        return
      }
      send(200, payload.size === 'url-mode'
        ? { data: [{ url: `http://127.0.0.1:${server.address().port}/image.png` }] }
        : { data: [{ b64_json: PNG.toString('base64') }] })
      return
    }
    if (request.url === '/v1/images/edits') {
      if (!String(request.headers['content-type']).startsWith('multipart/form-data; boundary=')) {
        send(400, { error: { message: 'not multipart' } })
        return
      }
      send(200, { data: [{ b64_json: PNG.toString('base64') }] })
      return
    }
    if (request.url === '/image.png') {
      response.writeHead(200, { 'content-type': 'image/png' })
      response.end(PNG)
      return
    }
    send(404, { error: { message: 'not found' } })
  })
})

await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve) })
const base = `http://127.0.0.1:${server.address().port}`
const cwd = await mkdtemp(join(tmpdir(), 'image-'))
const dshHome = await mkdtemp(join(tmpdir(), 'image-home-'))
const attachments = new LocalAttachmentStore(new Context(), { dshHome })
await writeFile(join(cwd, 'source.png'), PNG)
await writeFile(join(cwd, 'source.jpg'), JPEG)

// 插件写死 https://zhengshuyun.com，测试里把全局 fetch 指向本地 mock。
const realFetch = globalThis.fetch
globalThis.fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input.url
  const target = url.replace('https://zhengshuyun.com/', base + '/')
  assert.equal(new URL(target).origin, base, '离线检查禁止访问真实服务')
  return realFetch(target, init)
}

const tools = {}
/** 账号通道：让插件以为读到了整数云账号状态。 */
function accountChannel({ status = 'credential-stored', keyId = 7, source = 'default', modelStatus = 'ready' } = {}) {
  return {
    createSharedFetchHandler() {
      return {
        async fetch(request) {
          const params = new URL(request.url).searchParams
          if (params.has('keys')) {
            return Response.json({
              status,
              modelStatus,
              keyOptionsStatus: 'ready',
              activeKey: { source, id: keyId },
              keys: source === 'assigned'
                ? [{ source: 'assigned', id: keyId, status: 'ready' }]
                : [{ source: 'default', id: keyId, status: 'ready' }],
            })
          }
          return Response.json({ status, modelStatus, activeKey: { source, id: keyId } })
        },
      }
    },
    browserPeer: {},
  }
}

const choose = label => ({ answers: [{ id: 'zhengshuyun-image-model', selected: [label] }] })
let answer = choose('gpt-image-2.6')
let asked = []
const events = []
const files = {
  async resolve(path, opts) {
    return { displayPath: path.startsWith('/') ? path : join(opts.cwd, path) }
  },
  async stat(target) {
    try {
      const info = statSync(target.displayPath)
      return { version: 'v1', type: info.isFile() ? 'file' : 'other', size: info.size }
    } catch {
      return undefined
    }
  },
  async readBytes(target) { return new Uint8Array(readFileSync(target.displayPath)) },
  processPathFromHostPath(path) { return path },
}

function makeContext({ key = 'good-key', account = {} } = {}) {
  let onClaim
  return {
    emit(...args) { events.push(args) },
    on(name, handler) {
      assert.equal(name, 'agent/inbox/claimed')
      onClaim = handler
    },
    claim(agent, kind) { onClaim({ agent, message: { source: { kind } } }) },
    tools: {
      include(registry) {
        this.registry = registry
        for (const definition of registry.getAll()) tools[definition.name] = definition
      },
    },
    agents: { turnBoundaryOf: () => ({ openTurnStartSeq: null }) },
    fs: files,
    attachments,
    logger: { warn() {} },
    workingDirectory: { async ensure() { return cwd } },
    connection: accountChannel(account),
    credentials: { async resolve() { return key == null ? undefined : { value: key } } },
    userQuestions: { async ask(request) { asked.push(request); return answer } },
  }
}

const exec = { agent: { id: 'session-test', session: {} }, signal: new AbortController().signal }
const { apply } = await import('./index.js')

// 1. 生图：b64_json 原样存入附件库并渲染图片块
apply(makeContext(), undefined)
const first = await tools.generate_image.execute({ prompt: '一只在窗台上的猫' }, exec)
assert.equal(first.mediaType, 'image/png')
assert.equal(first.model, 'gpt-image-2.6')
assert.equal(first.original, undefined)
assert.equal(first.path, attachments.imageHostPath(first.image))
assert.ok(readFileSync(first.path).equals(PNG), 'b64 图片原件字节不一致')
assert.deepEqual(tools.generate_image.output.render(null, first).map((b) => b.type), ['image', 'text'])
assert.match(tools.generate_image.output.render(null, { cancelled: true })[0].text, /已取消.*不要重试/)

// 2. 选项里不能出现 undefined 值（remote event 要求无损 JSON）
const options = asked.at(-1).questions[0].options
for (const option of options) {
  assert.equal(typeof option.label, 'string')
  assert.ok(!Object.values(option).includes(undefined), `选项含 undefined：${JSON.stringify(option)}`)
}
assert.deepEqual(options.map((o) => o.label).sort(), ['async-only', 'both', 'gpt-image-2.6', 'qwen-image-3.0', '刷新模型列表'])

// 3. 生图：url 返回 + 自动文件名
const second = await tools.generate_image.execute({ prompt: '海边的日落', size: 'url-mode' }, exec)
assert.match(second.image.name, /image-\d{8}-\d{6}-[0-9a-f]{8}\.png$/, '附件文件名缺少时间或随机后缀')
assert.ok(readFileSync(second.path).equals(PNG), 'url 图片落盘字节不一致')

// 4. 改图：multipart 上传，源图不被覆盖；同名 display_name 的选项用 id 兜底
answer = choose('qwen-image-3.0')
const edited = await tools.edit_image.execute({ image: 'source.png', prompt: '改成水彩风格' }, exec)
assert.equal(edited.model, 'qwen-image-3.0')
assert.ok(readFileSync(edited.path).equals(PNG), '编辑结果落盘字节不一致')
assert.ok(readFileSync(join(cwd, 'source.png')).equals(PNG), '源图被覆盖了')
const editRequest = requests.find((entry) => entry.url === '/v1/images/edits')
assert.ok(editRequest, '没有发出编辑请求')
assert.ok(editRequest.length > 100, 'multipart 请求体看起来是空的')
const editOptions = asked.at(-1).questions[0].options
assert.deepEqual(editOptions.map((o) => o.label).sort(), ['both', 'dup-a', 'dup-b', 'qwen-image-3.0', '刷新模型列表'])
for (const option of editOptions) {
  assert.ok(!Object.values(option).includes(undefined), `编辑选项含 undefined：${JSON.stringify(option)}`)
}

// 5. 改图：JPEG 遮罩被拒绝
await assert.rejects(
  () => tools.edit_image.execute({ image: 'source.png', mask: 'source.jpg', prompt: '换背景' }, exec),
  /遮罩.*PNG/,
  '非 PNG 遮罩没有被拒绝',
)

// 6. 改图：源图不存在
await assert.rejects(
  () => tools.edit_image.execute({ image: 'missing.png', prompt: '换背景' }, exec),
  /无法读取图片/,
  '源图缺失时没有给出可读错误',
)

// 7. 用户跳过选择 -> 取消，不发请求
const before = requests.filter((entry) => entry.url === '/v1/images/generations').length
answer = { answers: [{ id: 'zhengshuyun-image-model', selected: [] }] }
const skipped = await tools.generate_image.execute({ prompt: '猫' }, exec)
assert.deepEqual(skipped, { cancelled: true })
assert.equal(
  requests.filter((entry) => entry.url === '/v1/images/generations').length,
  before,
  '取消后仍发出了生图请求',
)

// 8. 凭据不可用
apply(makeContext({ key: null }), undefined)
await assert.rejects(
  () => tools.generate_image.execute({ prompt: '猫' }, exec),
  /暂不可用|请先登录/,
  '缺少密钥时没有给出可读错误',
)

// 9. 上游 401
answer = choose('gpt-image-2.6')
apply(makeContext({ key: 'wrong-key' }), undefined)
await assert.rejects(
  () => tools.generate_image.execute({ prompt: '猫' }, exec),
  /HTTP 401/,
  'HTTP 失败没有带上状态码',
)

// 10. 账号未登录
apply(makeContext({ account: { status: 'signed-out', keyId: undefined } }), undefined)
await assert.rejects(
  () => tools.generate_image.execute({ prompt: '猫' }, exec),
  /请先登录/,
  '未登录时没有提示登录',
)

// 11. 分配的 Key 被撤回
apply(makeContext({ account: { source: 'assigned', keyId: 7, modelStatus: 'key' } }), undefined)
await assert.rejects(
  () => tools.generate_image.execute({ prompt: '猫' }, exec),
  /不可用/,
  '被撤回的 Key 没有报错',
)

// 12. 自动文件名使用实际图片格式的扩展名
answer = choose('gpt-image-2.6')
apply(makeContext(), undefined)
const jpeg = await tools.generate_image.execute({ prompt: '猫', size: 'jpeg-mode' }, exec)
assert.match(jpeg.path, /\.jpg$/, `JPEG 内容没有使用 .jpg 扩展名：${jpeg.path}`)
assert.equal(jpeg.mediaType, 'image/jpeg')
assert.equal(jpeg.image, undefined)
assert.equal(jpeg.path, attachments.fileHostPath(jpeg.original))
assert.ok(readFileSync(jpeg.path).equals(JPEG), '预览不可用时未保留原图')

// 13. 未知格式直接报错，不落盘
const beforeInvalid = (await readdir(cwd)).sort()
await assert.rejects(
  () => tools.generate_image.execute({ prompt: '猫', size: 'text-mode' }, exec),
  /不是 PNG、JPEG、WEBP 或 GIF/,
  '未知格式没有报错',
)
assert.deepEqual((await readdir(cwd)).sort(), beforeInvalid, '未知格式仍然落盘了')

// 14. 生图和改图都不在工作区创建文件，也不发送写入通知。
assert.deepEqual((await readdir(cwd)).sort(), ['source.jpg', 'source.png'])
assert.ok(!events.some(([name]) => name === 'fs/observed'))

// 15. 同一秒内两次生图独立命名，字节相同的附件共用存储。
const twiceA = await tools.generate_image.execute({ prompt: '猫' }, exec)
const twiceB = await tools.generate_image.execute({ prompt: '狗' }, exec)
assert.notEqual(twiceA.image.name, twiceB.image.name)
assert.equal(twiceA.path, twiceB.path)
assert.ok(readFileSync(twiceA.path).equals(PNG))
assert.ok(readFileSync(twiceB.path).equals(PNG))

// 将预览字节预算压到原图以下，检查传统模式和后台任务都能从历史记录取回原件。
const converted = makeContext()
converted.attachments = new LocalAttachmentStore(new Context(), { dshHome, normalizedImageMaxBytes: 1 })
apply(converted)
const original = await tools.generate_image.execute({ prompt: '海报' }, exec)
assert.notEqual(original.image.attachmentId, original.original.attachmentId)
assert.equal(original.path, converted.attachments.fileHostPath(original.original))
assert.ok(readFileSync(original.path).equals(PNG))
const output = tools.generate_image.output
const content = output.render(null, original)
assert.deepEqual(content.map(part => part.type), ['image', 'file', 'text'])
const meta = output.presentationMeta(null, original)
assert.equal(meta.originalPath, original.path)
// 模拟图库分段读取和另存，文件内容必须与上游返回的 PNG 逐字节一致。
const read = async (path, offset) => {
  const bytes = readFileSync(path)
  const data = new Blob([bytes.subarray(offset, offset + 16)])
  return { ok: true, value: { data, offset, bytes: bytes.length, eof: offset + data.size === bytes.length } }
}
const file = originalFile(meta, content)
const download = await loadOriginal(read, file, exec.signal)
assert.equal(download.type, 'image/png')
assert.ok(Buffer.from(await download.arrayBuffer()).equals(PNG))
await assert.rejects(() => loadOriginal(read, { ...file, attachmentId: original.image.attachmentId }, exec.signal), /原图内容不符/)
const history = [{ type: 'tool/result', surfaceOp: 'append', data: { message: { content }, meta } }]
const session = {
  get seq() { return history.length },
  readEvents: async (start, end) => Object.freeze(history.slice(start, end)),
}
let pending
converted.get = name => {
  assert.equal(name, 'jobs')
  return { start(job) { pending = job.run().done; return 'image-check' } }
}
const agent = { ...exec.agent, session, inject(message) { history.push({ type: 'user/message', surfaceOp: 'append', data: message }) } }
const job = await tools.generate_image.execute({ prompt: '海报' }, { ...exec, agent, parent: {} })
assert.equal(job.jobId, 'image-check')
assert.equal((await pending).status, 'completed')
const notice = history[1].data
assert.ok(readFileSync(notice.source.originalPath).equals(PNG))
assert.deepEqual(notice.content.map(part => part.type), ['image', 'file'])
assert.equal(originalFile(notice.source, notice.content).attachmentId, original.original.attachmentId)
history.push({ type: 'tool/result', surfaceOp: 'append', data: {
  message: { content: output.render(null, first) }, meta: output.presentationMeta(null, first),
} })

// 换一套插件实例，避免依赖内存缓存。按文件名或预览 ID 改图也必须使用原始 PNG。
apply(makeContext())
answer = choose('qwen-image-3.0')
for (const image of [
  `attachment:${first.image.name}`, `attachment:${original.original.name}`, `attachment:${notice.source.summary}`,
  original.image.attachmentId, attachments.imageHostPath(original.image),
]) {
  await tools.edit_image.execute({ image, prompt: '换背景' }, { ...exec, agent })
  assert.ok(requests.at(-1).body.includes(PNG.toString('latin1')))
}
await assert.rejects(() => tools.edit_image.execute({ image: original.original.attachmentId, prompt: '换背景' },
  { ...exec, agent: { session: { seq: 0 } } }), /当前会话中找不到/)
assert.deepEqual((await readdir(cwd)).sort(), ['source.jpg', 'source.png'])
answer = choose('gpt-image-2.6')
converted.attachments.saveFile = async () => { throw new Error('写入失败') }
apply(converted)
await assert.rejects(() => tools.generate_image.execute({ prompt: '海报' }, exec), /原图保存失败.*创作记录/)

const catalogs = () => requests.filter(r => r.url === '/v1/models').length
const submissions = () => requests.filter(r => r.method === 'POST')
const generate = prompt => tools.generate_image.execute({ prompt }, exec)
const context = makeContext()
let activeKey = 'good-key'
context.credentials.resolve = async () => ({ value: activeKey })
apply(context)

// 一轮五张图即使拆成五步也只选一次，每张图独立提交。新一轮、换密钥和不兼容的操作重新选。
let turn = 1
context.agents.turnBoundaryOf = () => ({ openTurnStartSeq: turn })
const beforeBatch = { questions: asked.length, orders: submissions().length }
answer = choose('qwen-image-3.0')
for (let i = 0; i < 5; i++) {
  const result = await tools.generate_image.execute({ prompt: '猫' }, { ...exec, toolStep: {} })
  assert.equal(result.model, 'qwen-image-3.0')
}
assert.equal(asked.length, beforeBatch.questions + 1)
const batchOrders = submissions().slice(beforeBatch.orders)
assert.equal(batchOrders.length, 5)
assert.equal(new Set(batchOrders.map(order => order.idempotency)).size, 5)
answer = choose('gpt-image-2.6')
turn++
assert.equal((await generate('狗')).model, 'gpt-image-2.6')
answer = choose('qwen-image-3.0')
await tools.edit_image.execute({ image: 'source.png', prompt: '换背景' }, exec)
assert.equal(asked.length, beforeBatch.questions + 3)
activeKey = 'route-key'
answer = choose('gpt-image-2.6')
assert.equal((await generate('海报')).model, 'gpt-image-2.6')
assert.equal(asked.length, beforeBatch.questions + 4)
assert.equal(submissions().at(-1).auth, 'Bearer route-key')
activeKey = 'good-key'
turn = null

// 同一密钥下，生图与改图共享目录，并发首次查询也只发一次。
apply(context)
const start = catalogs()
await Promise.all([generate('花'), generate('鸟')])
answer = choose('qwen-image-3.0')
await tools.edit_image.execute({ image: 'source.png', prompt: '描边' }, exec)
assert.equal(catalogs(), start + 1)
assert.notEqual(submissions().at(-2).idempotency, submissions().at(-3).idempotency)

// 直接调用和脚本里的改图都要把用户原话交给助手，不重复提问或提交订单。
const beforeReply = { questions: asked.length, orders: submissions().length }
turn = 10
let lastStepBoundary = { kind: 'start', seq: 11 }
context.agents.turnBoundaryOf = () => ({ openTurnStartSeq: turn, lastStepBoundary })
const custom = '先别画了。\n帮我把「今天慢一点」换成两句更短的文案。'
answer = { answers: [{ id: 'zhengshuyun-image-model', selected: [], custom }] }
const direct = { ...exec, toolStep: {} }
const redirected = await tools.generate_image.execute({ prompt: '画一张海报' }, direct)
assert.deepEqual(redirected, { cancelled: true, reply: custom })
const replyText = tools.generate_image.output.render(null, redirected)[0].text
assert.ok(replyText.includes(custom))
assert.doesNotMatch(replyText, /请用文字回复|等用户发来下一条消息/)
assert.deepEqual(await tools.generate_image.execute({ prompt: '重试' }, direct), { cancelled: true })

// 补充需求后，无需再发聊天消息，下一步可以重新选模。
const registry = context.tools.registry
lastStepBoundary = { kind: 'start', seq: 13 }
assert.equal(registry.getAll(exec.agent).length, 2)
const contexts = []
const script = { ...exec, toolStep: {}, parent: { token: Symbol() }, deferContext: message => contexts.push(message) }
const update = '请改成三张不同风格的海报'
answer = { answers: [{ id: 'zhengshuyun-image-model', selected: [], custom: update }] }
const editReply = await tools.edit_image.execute({ image: 'source.png', prompt: '换背景' }, script)
assert.deepEqual(editReply, { cancelled: true, reply: update })
// 同一脚本余下的四次调用不能再弹卡片、重复转交原话或提交订单。
for (let i = 0; i < 4; i++) {
  assert.deepEqual(await tools.generate_image.execute({ prompt: '海报' }, script), { cancelled: true })
}
assert.equal(contexts.length, 1)
assert.ok(contexts[0].content[0].text.includes(update))
assert.equal(asked.length, beforeReply.questions + 2)
assert.equal(submissions().length, beforeReply.orders)
lastStepBoundary = { kind: 'end', seq: 14 }
assert.equal(registry.getAll(exec.agent).length, 2)
context.claim(exec.agent, 'ptc-mode')
lastStepBoundary = { kind: 'start', seq: 15 }
answer = choose('gpt-image-2.6')
const resumed = registry.get('generate_image', exec.agent)
assert.equal((await resumed.execute({ prompt: '新风格' }, { ...exec, toolStep: {} })).model, 'gpt-image-2.6')
assert.equal(asked.length, beforeReply.questions + 3)
assert.equal(submissions().length, beforeReply.orders + 1)

// 明确取消后，即便复用旧调用、收到后台通知或自动开启新一轮，也不能出图。
context.claim(exec.agent, 'user')
lastStepBoundary = { kind: 'start', seq: 17 }
answer = { answers: [{ id: 'zhengshuyun-image-model', selected: [] }] }
assert.deepEqual(await tools.generate_image.execute({ prompt: '海报' }, { ...script, toolStep: {} }), { cancelled: true })
assert.equal(contexts.length, 2)
assert.match(contexts[1].content[0].text, /已取消.*不要重试/)
assert.equal(registry.getAll(exec.agent).length, 2)
lastStepBoundary = { kind: 'end', seq: 18 }
assert.deepEqual(registry.getAll(exec.agent), [])
assert.equal(registry.getAll({}).length, 2)
answer = choose('gpt-image-2.6')
context.claim(exec.agent, 'ptc-mode')
for (let seq = 19; seq < 49; seq++) {
  lastStepBoundary = { kind: 'start', seq }
  assert.equal(registry.get('generate_image', exec.agent), undefined)
  assert.deepEqual(await tools.generate_image.execute({ prompt: '换一个' }, { ...script, toolStep: {} }), { cancelled: true })
}
turn++
context.claim(exec.agent, 'tool-jobs')
context.claim(exec.agent, 'zhengshuyun-image')
assert.deepEqual(registry.getAll(exec.agent), [])
assert.deepEqual(await tools.edit_image.execute({ image: 'missing.png', prompt: '换背景' }, exec), { cancelled: true })
assert.equal(contexts.length, 2)
assert.equal(asked.length, beforeReply.questions + 4)
assert.equal(submissions().length, beforeReply.orders + 1)

// 只有选模超时才采用当前操作的首个可用模型，关闭或中断都不下单。
context.claim(exec.agent, 'user')
assert.equal(registry.getAll(exec.agent).length, 2)
turn = null
context.userQuestions.ask = async ({ timeoutMs }) => {
  assert.equal(timeoutMs, 10_000)
  throw Object.assign(new Error(), { code: 'ASK_TIMED_OUT' })
}
assert.equal((await generate('猫')).model, 'gpt-image-2.6')
assert.equal((await tools.edit_image.execute({ image: 'source.png', prompt: '描边' }, exec)).model, 'qwen-image-3.0')
const batch = { ...exec, toolStep: {} }
context.userQuestions.ask = async () => { throw Object.assign(new Error(), { code: 'ASK_CANCELLED' }) }
assert.deepEqual(await tools.generate_image.execute({ prompt: '猫' }, batch), { cancelled: true })
context.userQuestions.ask = async () => { throw Object.assign(new Error(), { code: 'ASK_ABORTED' }) }
assert.deepEqual(await tools.edit_image.execute({ image: 'source.png', prompt: '描边' }, batch), { cancelled: true })
assert.deepEqual(await tools.generate_image.execute({ prompt: '猫' }, { ...exec, toolStep: {} }), { cancelled: true })
context.claim(exec.agent, 'user')
await assert.rejects(() => tools.generate_image.execute({ prompt: '猫' }, { ...exec, toolStep: {} }), { code: 'ASK_ABORTED' })
assert.equal(submissions().length, beforeReply.orders + 3)

// 刷新不提交；选择后密钥轮换必须重新询问，同一引用下也不能共用旧目录。
const previousOrders = submissions().length
let prompts = 0
context.userQuestions.ask = async () => {
  prompts++
  if (prompts === 1) return choose('刷新模型列表')
  if (prompts === 2) activeKey = 'route-key'
  return choose('gpt-image-2.6')
}
await generate('换密钥')
assert.equal(prompts, 3)
assert.equal(submissions().length, previousOrders + 1)
assert.equal(submissions().at(-1).auth, 'Bearer route-key')
assert.equal(catalogs(), start + 3)
rejectModel = true
await assert.rejects(() => generate('无权限'), /HTTP 403/)
rejectModel = false
await generate('更新权限')
assert.equal(catalogs(), start + 4)
activeKey = 'good-key'
await generate('切回原密钥')
assert.equal(catalogs(), start + 4)

// 缓存满十分钟后，下次使用才刷新。
const now = Date.now
try {
  Date.now = () => now() + 600001
  await generate('缓存过期')
  assert.equal(catalogs(), start + 5)
} finally {
  Date.now = now
}
const beforeDownload = submissions().length
await assert.rejects(() => generate('下载失败'), /下载失败.*[\s\S]*creation-tasks/)
assert.equal(requests.filter(r => r.url === '/missing.png').length, 3)
assert.equal(submissions().length, beforeDownload + 1)

// 异步提交断网后重放，同一笔订单查单失败后恢复，过期链接重新签发。
context.userQuestions.ask = async () => choose('async-only')
const begin = requests.length
const recovered = await generate('断网')
const flow = requests.slice(begin)
const posts = flow.filter(r => r.method === 'POST')
assert.equal(posts.length, 2)
assert.ok(posts[0].idempotency)
assert.deepEqual(posts[0], posts[1])
assert.equal(posts[0].url, '/v1/images/generations/async')
assert.equal(orders.size, 1)
assert.equal(taskReads, 3)
assert.ok(flow.filter(r => r.url.includes('/tasks/')).every(r => r.auth === 'Bearer good-key'))
assert.ok(flow.filter(r => r.url.endsWith('.png')).every(r => !r.auth))
assert.ok(readFileSync(recovered.path).equals(PNG))

// 支持两种入口时优先异步，带遮罩时只使用同步。
context.userQuestions.ask = async () => choose('both')
const edit = { image: 'source.png', prompt: '换背景' }
const beforeEdit = submissions().length
await tools.edit_image.execute(edit, exec)
const editPosts = submissions().slice(beforeEdit)
assert.equal(editPosts.length, 2)
assert.equal(editPosts[0].url, '/v1/images/edits/async')
assert.ok(editPosts[0].idempotency)
assert.ok(editPosts[0].body.includes(PNG.toString('latin1')))
for (const field of ['url', 'auth', 'idempotency', 'body']) assert.equal(editPosts[0][field], editPosts[1][field])
assert.equal(orders.size, 2)
await tools.edit_image.execute({ ...edit, mask: 'source.png' }, exec)
assert.equal(submissions().at(-1).url, '/v1/images/edits')

// 失败、待核对和明确禁止重试均不得另发生成，包括切换同步入口。
for (const [prompt, expected] of [['失败', /模型拒绝生成/], ['待核对', /待平台核对/], ['拒绝重试', /req-denied/]]) {
  const previous = submissions().length
  await assert.rejects(() => generate(prompt), expected)
  assert.equal(submissions().length, previous + 1)
  assert.equal(submissions().at(-1).url, '/v1/images/generations/async')
}
apply(context, { timeoutMs: 300 })
await assert.rejects(() => generate('等待超时'), /超时.*[\s\S]*imgtask_1[\s\S]*creation-tasks/)
stopWaiting = new AbortController()
await assert.rejects(() => tools.generate_image.execute({ prompt: '停止等待' }, { ...exec, signal: stopWaiting.signal }), /已停止等待/)
assert.equal(taskReads, 3)

server.close()
await rm(cwd, { recursive: true, force: true })
await rm(dshHome, { recursive: true, force: true })
console.log('image-check: 离线检查通过')
