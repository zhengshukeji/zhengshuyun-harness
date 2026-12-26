import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'

export const GATEWAY = 'https://zhengshuyun.com'
export const HISTORY = GATEWAY + '/console/ai/creation-tasks'
const POLL_MS = 5000
const DOWNLOAD_MS = 60000

export function linkedSignal(signal, timeoutMs) {
  const timeout = AbortSignal.timeout(timeoutMs)
  return signal === undefined ? timeout : AbortSignal.any([signal, timeout])
}

function failureDetail(payload, apiKey) {
  const message = payload?.error?.message ?? payload?.error
  if (typeof message !== 'string') return ''
  return message.replaceAll(apiKey, '[已隐藏]').replace(/（请求 ID：[^）]+）$/u, '').slice(0, 500)
}

// 只有提交阶段可以重放 POST。查单和下载都不能重新发起生成。
async function gatewayRequest(job, signal, body) {
  const submitting = body !== undefined
  const path = submitting ? job.endpoint : '/v1/images/tasks/' + encodeURIComponent(job.taskId)
  const headers = { authorization: 'Bearer ' + job.apiKey }
  if (submitting) {
    headers['Idempotency-Key'] = job.idempotencyKey
    if (typeof body === 'string') headers['content-type'] = 'application/json'
  }
  const retries = submitting ? 1 : 3
  for (let attempt = 0; ; attempt++) {
    if (attempt > 0) await sleep(submitting ? 1000 : POLL_MS, undefined, { signal })
    signal.throwIfAborted()
    let response
    let payload
    try {
      response = await fetch(GATEWAY + path, {
        method: submitting ? 'POST' : 'GET',
        headers, body, redirect: 'error',
        signal: submitting ? signal : linkedSignal(signal, 15000),
      })
      const requestId = response.headers.get('x-request-id')
      if (requestId && submitting) job.requestId = requestId
      if (requestId && !submitting) job.queryId = requestId
      payload = await response.json()
    } catch (error) {
      signal.throwIfAborted()
      // 错误页可能不是 JSON，仍以 HTTP 状态及网关的重试指示为准。
      if (response === undefined || response.ok) {
        const interrupted = error instanceof TypeError || error.name === 'TimeoutError'
        if (interrupted && attempt < retries && response?.headers.get('x-should-retry') !== 'false') continue
        const action = submitting ? '提交图片请求' : '查询图片任务'
        throw new Error(action + (interrupted ? '时网络中断，结果尚未确认。' : '时收到无效响应。'), { cause: error })
      }
    }
    if (response.ok) return payload
    const status = response.status
    if (status === 401 || status === 403 || (submitting && status === 404)) job.invalidate()
    if (!submitting && attempt < retries && (status === 429 || status >= 500)
      && response.headers.get('x-should-retry') !== 'false') continue
    const action = submitting ? '图片请求失败' : '图片查单失败'
    const detail = failureDetail(payload, job.apiKey)
    throw new Error(`${action}（HTTP ${status}）${detail}`)
  }
}

function taskResult(job, task) {
  switch (task?.status) {
    case 'completed':
      if (task.result?.data?.length) return task.result
      if (task.expires_at * 1000 <= Date.now()) throw new Error('图片已过期，无法重新下载。')
      throw new Error('图片任务已完成，但没有可下载的结果。')
    case 'failed':
      throw new Error('图片任务失败。' + failureDetail(task, job.apiKey))
    case 'indeterminate':
      throw new Error('图片任务待平台核对，请勿重复提交。')
    case 'processing':
    case 'queued':
    case 'in_progress':
      return undefined
    default:
      throw new Error('无法识别图片任务状态。')
  }
}

async function generate(job, body, deadline) {
  let payload = await gatewayRequest(job, deadline, body)
  // 同步请求的幂等重放也可能返回尚在处理的任务。
  if (typeof payload?.task_id === 'string' && payload.task_id.trim()) job.taskId = payload.task_id
  if (payload?.data?.length) return payload
  if (!job.taskId) throw new Error('平台未返回图片或任务号。')
  if (payload.status === undefined) payload = { status: 'processing' }
  for (;;) {
    const result = taskResult(job, payload)
    if (result) return result
    await sleep(POLL_MS, undefined, { signal: deadline })
    payload = await gatewayRequest(job, deadline)
  }
}

async function download(job, result, signal) {
  let image = result?.data?.[0]
  if (image?.b64_json) return Buffer.from(image.b64_json, 'base64')
  for (let attempt = 0; ; attempt++) {
    if (!image?.url) throw new Error('平台未返回图片下载地址。')
    if (attempt > 0) await sleep(1000, undefined, { signal })
    let response
    try {
      // 签名链接不携带网关密钥，下载单独计时。
      response = await fetch(image.url, { redirect: 'error', signal: linkedSignal(signal, DOWNLOAD_MS) })
      if (response.ok) return new Uint8Array(await response.arrayBuffer())
    } catch (error) {
      signal?.throwIfAborted()
      if (attempt >= 2 || response?.headers.get('x-should-retry') === 'false') {
        throw new Error('图片已生成，但下载超时或网络中断。', { cause: error })
      }
      continue
    }
    await response.body?.cancel()
    if (attempt >= 2 || response.headers.get('x-should-retry') === 'false') {
      throw new Error(`图片已生成，但下载失败（HTTP ${response.status}）。`)
    }
    if (job.taskId && [401, 403, 410].includes(response.status)) {
      const task = await gatewayRequest(job, linkedSignal(signal, DOWNLOAD_MS))
      image = taskResult(job, task)?.data?.[0]
    }
  }
}

/** 用户每次确认只生成一个幂等键，原密钥、请求体和入口在整个调用期间固定。 */
export async function requestImage(selected, body, signal, timeoutMs, finish) {
  signal?.throwIfAborted()
  const job = { ...selected, idempotencyKey: randomUUID() }
  const deadline = linkedSignal(signal, timeoutMs)
  let result
  try {
    result = await generate(job, body, deadline)
    const bytes = await download(job, result, signal)
    signal?.throwIfAborted()
    return await finish(bytes)
  } catch (error) {
    const ids = []
    if (job.taskId) ids.push('任务号：' + job.taskId)
    if (job.requestId) ids.push('请求 ID：' + job.requestId)
    if (job.queryId && job.queryId !== job.requestId) ids.push('查单请求 ID：' + job.queryId)
    let message = error.message
    if (signal?.aborted) message = '已停止等待，提交的任务仍可能继续执行并计费。'
    else if (!result && deadline.aborted) message = '等待图片生成超时，任务仍可能在处理中。'
    throw new Error([message, ...ids, '请先查看[整数云创作记录](' + HISTORY + ')，避免重复生成扣费。'].join('\n'), { cause: error })
  }
}
