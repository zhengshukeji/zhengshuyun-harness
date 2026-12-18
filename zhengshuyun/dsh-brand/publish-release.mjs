/** 上传并校验当前平台的发布文件，再更新官网和客户端使用的下载入口。 */

import { execFile } from 'node:child_process'
import { openAsBlob, readFileSync, statSync } from 'node:fs'
import { mkdtempDisposable, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { installerDigest, verifyRelease } from '../../apps/desktop/src/updates/release-manifest.ts'
import { gt, valid } from 'semver'
import { desktopVersionMetadataFilename, resolveZhengshuyunUpdateFeed } from './desktop-build.mjs'

const [directory, tag, target] = process.argv.slice(2)
const version = tag?.startsWith('v') ? valid(tag.slice(1)) : null
if (!directory || !version || version.includes('-') || tag !== `v${version}`) {
  throw new Error('需要提供 Actions 产物目录和格式为 vX.Y.Z 的正式版标签')
}
if (target !== 'mac-arm64' && target !== 'mac-x64' && target !== 'win-x64') {
  throw new Error('发布平台必须是 mac-arm64、mac-x64 或 win-x64')
}

const manifest = join(directory, desktopVersionMetadataFilename)
const release = verifyRelease(JSON.parse(readFileSync(manifest, 'utf8')), target)
if (release?.version !== version) {
  throw new Error(`${target} 清单验签失败或版本与 tag ${tag} 不一致`)
}
const extension = target === 'win-x64' ? 'exe' : 'dmg'
const stem = `zhengshuyun-harness-${version}-${target}`
const filename = `${stem}.${extension}`
const installer = join(directory, filename)
const stat = statSync(installer)
if (!stat.isFile() || stat.size !== release.size || (await installerDigest(installer)).sha512 !== release.sha512) {
  throw new Error(`${target} 安装包与签名清单不符`)
}

// 同一平台的发布串行执行，延迟完成的旧标签不能覆盖新版下载入口。
const base = resolveZhengshuyunUpdateFeed(target).publicUrl
const url = new URL(desktopVersionMetadataFilename, base)
const response = await fetch(url, {
  headers: { 'cache-control': 'no-cache' },
  redirect: 'error',
  signal: AbortSignal.timeout(15_000),
})
if (response.status !== 404) {
  if (!response.ok) throw new Error(`无法读取 ${target} 的发布版本，HTTP ${response.status}`)
  const published = valid((await response.json())?.version)
  if (published === null) throw new Error(`${target} 的线上版本清单无效`)
  if (!published.includes('-') && gt(published, version)) throw new Error(`${target} 已发布更新的版本 ${published}`)
}

const run = promisify(execFile)
const region = 'cn-hangzhou'
const partSize = 8 * 1024 * 1024
const parallel = 4

async function oss(operation, key, ...options) {
  const { stdout } = await run('ossutil', [
    'api', operation, '--region', region, '--bucket', 'zhengshuyun-assets', '--key', key,
    '--read-timeout', '30', '--retry-times', '4', ...options,
  ], { timeout: 180_000, killSignal: 'SIGKILL' })
  return stdout
}

async function uploadFile(key, path, filename, immutable) {
  const source = await openAsBlob(path)
  const count = Math.ceil(source.size / partSize)
  await using scratch = await mkdtempDisposable(join(directory, 'oss-parts-'))
  const overwrite = immutable ? ['--forbid-overwrite', 'true'] : []
  console.log(`开始上传 ${key}，共 ${count} 片`)
  const result = await oss('initiate-multipart-upload', key, '--output-format', 'raw',
    '--cache-control', 'no-cache', '--content-disposition', `attachment; filename="${filename}"`, ...overwrite)
  const uploadId = /<UploadId>([^<]+)<\/UploadId>/u.exec(result)?.[1]
  if (!uploadId) throw new Error(`OSS 初始化分片上传未返回 UploadId：${key}`)

  try {
    for (let start = 0; start < count; start += parallel) {
      const length = Math.min(parallel, count - start)
      // 同批分片全部结束后才能复用临时文件或中止上传。
      const parts = await Promise.allSettled(Array.from({ length }, async (_, slot) => {
        const index = start + slot
        const path = join(scratch.path, String(slot))
        await writeFile(path, await source.slice(index * partSize, (index + 1) * partSize).bytes())
        await oss('upload-part', key, '--upload-id', uploadId, '--part-number', String(index + 1), '--body', `file://${path}`)
      }))
      const failures = parts.filter(part => part.status === 'rejected')
      if (failures.length) throw new AggregateError(failures.map(part => part.reason), `${key} 分片上传失败`)
      console.log(`${key} 已上传 ${start + length}/${count} 片`)
    }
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

// 同一版本只允许用相同内容重试，入口文件则在带版本号的文件全部校验通过后更新。
async function publishFile(sourceName, name = sourceName, immutable = true) {
  const path = join(directory, sourceName)
  const size = statSync(path).size
  const downloadName = immutable ? name : sourceName
  const { stdout } = await run('ossutil', ['hash', 'crc64', path, '--region', region], { timeout: 60_000 })
  const crc64 = /^(\d+)\s/u.exec(stdout.trim())?.[1]
  if (!crc64) throw new Error(`无法读取 ${sourceName} 的本地 CRC64`)
  let response = immutable ? await fileHeaders(name) : undefined
  if (!response || response.status === 404) {
    await uploadFile(prefix + name, path, downloadName, immutable)
    response = await fileHeaders(name)
  }
  verifyFile(name, response, crc64, downloadName, size)
}

await publishFile(filename)
// 旧客户端同时核对兼容地址、文件名和文件摘要。
await publishFile(filename, release.filename)
const payload = target === 'win-x64' ? filename : `${stem}.zip`
if (payload !== filename) await publishFile(payload)
await publishFile(`${payload}.blockmap`)
await publishFile(filename, `latest.${extension}`, false)
console.log(`发布 ${target} 的版本清单 ${version}`)
await oss('put-object', prefix + desktopVersionMetadataFilename, '--body', `file://${manifest}`, '--cache-control', 'no-cache')
const channel = target === 'win-x64' ? 'stable.yml' : 'stable-mac.yml'
await oss('put-object', prefix + channel, '--body', `file://${join(directory, channel)}`,
  '--content-type', 'application/yaml', '--cache-control', 'no-cache')
