/** 上传并校验当前平台的发布文件，再更新官网和客户端使用的下载入口。 */

import { execFile } from 'node:child_process'
import { openAsBlob, readFileSync, statSync } from 'node:fs'
import { mkdtempDisposable, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { load } from 'js-yaml'
import { gt, valid } from 'semver'
import { resolveZhengshuyunUpdateFeed } from './desktop-build.mjs'

const [directory, tag, target] = process.argv.slice(2)
const version = tag?.startsWith('v') ? valid(tag.slice(1)) : null
if (!directory || !version || version.includes('-') || tag !== `v${version}`) {
  throw new Error('需要提供 Actions 产物目录和格式为 vX.Y.Z 的正式版标签')
}
if (target !== 'mac-arm64' && target !== 'mac-x64' && target !== 'win-x64') {
  throw new Error('发布平台必须是 mac-arm64、mac-x64 或 win-x64')
}

const channel = target === 'win-x64' ? 'stable.yml' : 'stable-mac.yml'
const manifest = join(directory, channel)
const yaml = readFileSync(manifest, 'utf8')
const metadata = load(yaml)
if (metadata?.version !== version || typeof metadata.releaseNotes !== 'string' || !metadata.releaseNotes.trim()) {
  throw new Error(`${channel} 版本或更新说明无效`)
}
const extension = target === 'win-x64' ? 'exe' : 'dmg'
const stem = `zhengshuyun-harness-${version}-${target}`
const filename = `${stem}.${extension}`
// 同一平台的发布串行执行，延迟完成的旧标签不能覆盖新版下载入口。
const base = resolveZhengshuyunUpdateFeed(target).publicUrl
const url = new URL(channel, base)
const response = await fetch(url, {
  headers: { 'cache-control': 'no-cache' },
  redirect: 'error',
  signal: AbortSignal.timeout(15_000),
})
if (response.status !== 404) {
  if (!response.ok) throw new Error(`无法读取 ${target} 的发布版本，HTTP ${response.status}`)
  const published = valid(load(await response.text())?.version)
  if (published === null) throw new Error(`${target} 的线上版本清单无效`)
  if (!published.includes('-') && gt(published, version)) throw new Error(`${target} 已发布更新的版本 ${published}`)
}

const run = promisify(execFile)
const region = 'cn-hangzhou'
const bucket = 'zhengshuyun-assets'
const partSize = 8 * 1024 * 1024
const parallel = 4
const partTimeout = 45_000
const partAttempts = 3

async function oss(operation, key, ...options) {
  let timeout = 180_000
  if (operation === 'upload-part') timeout = partTimeout
  if (operation === 'head-object') timeout = 15_000
  const { stdout } = await run('ossutil', [
    'api', operation, '--region', region, '--bucket', bucket, '--key', key,
    '--connect-timeout', '10', '--read-timeout', '30', '--retry-times', '4', ...options,
  ], { timeout, killSignal: 'SIGKILL' })
  return stdout
}

function timedOut(error) {
  return error.killed && error.signal === 'SIGKILL'
}

async function uploadParts(key, uploadId, source) {
  const count = Math.ceil(source.size / partSize)
  await using scratch = await mkdtempDisposable(join(directory, 'oss-parts-'))
  const failures = []
  let next = 1
  let completed = 0
  console.log(`开始上传 ${key}，共 ${count} 片`)

  // ossutil 自行处理请求重试。只有进程超时才用同一个分片号和相同内容重新上传。
  async function uploadPart(number, path) {
    for (let attempt = 1; ; attempt++) {
      try {
        await oss('upload-part', key, '--upload-id', uploadId, '--part-number', String(number), '--body', `file://${path}`)
        return
      } catch (error) {
        if (!timedOut(error) || attempt >= partAttempts || failures.length) throw error
        console.warn(`${key} 第 ${number} 片上传超时，准备第 ${attempt + 1}/${partAttempts} 次上传`)
        await delay(1000 * 2 ** (attempt - 1))
        if (failures.length) throw error
      }
    }
  }

  async function worker(slot) {
    const path = join(scratch.path, String(slot))
    while (!failures.length && next <= count) {
      const number = next++
      const offset = (number - 1) * partSize
      await writeFile(path, await source.slice(offset, offset + partSize).bytes(), { mode: 0o600 })
      if (failures.length) return
      await uploadPart(number, path)
      completed++
      if (completed % parallel === 0 || completed === count) console.log(`${key} 已上传 ${completed}/${count} 片`)
    }
  }

  // 首次失败后停止分配新分片，等所有进程退出后才能清理临时文件和 OSS 分片。
  await Promise.all(Array.from({ length: Math.min(parallel, count) }, async (_, slot) => {
    try {
      await worker(slot)
    } catch (error) {
      failures.push(error)
    }
  }))
  if (failures.length) throw new AggregateError(failures, `${key} 分片上传失败`)
}

async function uploadFile(key, path, filename, immutable) {
  const source = await openAsBlob(path)
  const overwrite = immutable ? ['--forbid-overwrite', 'true'] : []
  const headers = ['--cache-control', 'no-cache', '--content-disposition', `attachment; filename="${filename}"`]
  if (source.size <= partSize) {
    await oss('put-object', key, '--body', `file://${path}`, ...headers, ...overwrite)
    return
  }
  const started = performance.now()
  const result = await oss('initiate-multipart-upload', key, '--output-format', 'raw', ...headers, ...overwrite)
  const uploadId = /<UploadId>([^<]+)<\/UploadId>/u.exec(result)?.[1]
  if (!uploadId) throw new Error(`OSS 初始化分片上传未返回 UploadId：${key}`)

  try {
    await uploadParts(key, uploadId, source)
    // OSS 按分片号合并，带版本号的文件在合并时仍须禁止覆盖。
    await oss('complete-multipart-upload', key, '--upload-id', uploadId, '--complete-all', 'yes', ...overwrite)
  } catch (error) {
    try {
      await oss('abort-multipart-upload', key, '--upload-id', uploadId)
    } catch (abortError) {
      throw new AggregateError([error, abortError], `${key} 上传失败，清理分片也失败`)
    }
    throw error
  }
  const seconds = (performance.now() - started) / 1000
  const speed = source.size / (1024 * 1024) / seconds
  console.log(`${key} 上传耗时 ${seconds.toFixed(1)} 秒，平均 ${speed.toFixed(2)} MiB/s`)
}

async function fileHeaders(name) {
  return fetch(new URL(name, base), {
    method: 'HEAD', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15_000),
  })
}

function verifyFile(name, response, crc64, filename, size) {
  if (response.status !== 200) throw new Error(`无法校验 ${name}，HTTP ${response.status}`)
  const headers = response.headers
  if (headers.get('content-disposition') !== `attachment; filename="${filename}"`
    || headers.get('content-length') !== String(size)) {
    throw new Error(`${name} 文件名或大小不符，停止发布`)
  }
  const actual = headers.get('x-oss-hash-crc64ecma')
  if (actual !== crc64) throw new Error(`${name} CRC64 校验失败，本地 ${crc64}，OSS ${actual ?? '未返回'}，停止发布`)
  console.log(`${name} CRC64 校验通过`)
}

const prefix = `zhengshuyun-harness/${target}/`

// 同一版本只允许用相同内容重试。
async function publishVersioned(name) {
  const path = join(directory, name)
  const size = statSync(path).size
  const { stdout } = await run('ossutil', ['hash', 'crc64', path, '--region', region], { timeout: 60_000 })
  const crc64 = /^(\d+)\s/u.exec(stdout.trim())?.[1]
  if (!crc64) throw new Error(`无法读取 ${name} 的本地 CRC64`)
  let response = await fileHeaders(name)
  if (response.status === 404) {
    await uploadFile(prefix + name, path, name, true)
    response = await fileHeaders(name)
  }
  verifyFile(name, response, crc64, name, size)
  return { path, crc64, size, etag: response.headers.get('etag') }
}

// 公网下载通过 CDN 回源，不能据此判断发布角色是否有 OSS 源文件读取权限。
async function canCopyInstaller(key) {
  try {
    await oss('head-object', key)
    return true
  } catch (error) {
    if (typeof error.code !== 'number' && !timedOut(error)) throw error
    console.warn(`发布角色未能读取 ${key}，改用本地安装包更新官网入口。请检查网络和 oss:GetObject 权限。`, error)
    return false
  }
}

async function publishLatest({ path, crc64, size, etag }) {
  const name = `latest.${extension}`
  const source = prefix + filename
  const key = prefix + name
  if (etag && await canCopyInstaller(source)) {
    console.log(`在 OSS 内复制 ${source} 到 ${key}`)
    await oss('copy-object', key, '--copy-source', `/${bucket}/${source}`,
      '--copy-source-if-match', etag.replace(/^"(.+)"$/u, '$1'), '--metadata-directive', 'COPY')
  } else {
    await uploadFile(key, path, filename, false)
  }
  verifyFile(name, await fileHeaders(name), crc64, filename, size)
}

const installer = await publishVersioned(filename)
const payload = target === 'win-x64' ? filename : `${stem}.zip`
if (payload !== filename) await publishVersioned(payload)
await publishVersioned(`${payload}.blockmap`)
await publishLatest(installer)
console.log(`发布 ${target} 的版本清单 ${version}`)
await oss('put-object', prefix + channel, '--body', `file://${manifest}`,
  '--content-type', 'application/yaml', '--cache-control', 'no-cache')
const published = await fetch(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15_000) })
if (!published.ok || await published.text() !== yaml) {
  throw new Error(`${channel} 公网内容与本次发布不一致，请检查 OSS 和 CDN 缓存`)
}
