/** 将同一版本的三个试装包发布到整数云 OSS，并最后更新版本清单。 */

import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { gt, valid } from 'semver'
import { desktopVersionMetadataFilename, resolveZhengshuyunUpdateFeed } from './desktop-build.mjs'

const [artifacts, tag] = process.argv.slice(2)
const version = tag?.startsWith('v') ? valid(tag.slice(1)) : null
if (!artifacts || !version || tag !== `v${version}`) {
  throw new Error('需要提供 Actions 产物目录和格式为 v<版本号> 的 tag')
}

/** @type {ReadonlyArray<{ target: 'mac-arm64' | 'mac-x64' | 'win-x64', extension: 'dmg' | 'exe' }>} */
const targets = [
  { target: 'mac-arm64', extension: 'dmg' },
  { target: 'mac-x64', extension: 'dmg' },
  { target: 'win-x64', extension: 'exe' },
]
const packages = targets.map(({ target, extension }) => {
  const directory = join(artifacts, `zhengshuyun-harness-${target}-unsigned`)
  const manifest = join(directory, desktopVersionMetadataFilename)
  if (JSON.parse(readFileSync(manifest, 'utf8'))?.version !== version) {
    throw new Error(`${target} 安装包版本与 tag ${tag} 不一致`)
  }
  const file = join(directory, `zhengshuyun-harness-${version}-${target}-unsigned.${extension}`)
  const stat = statSync(file)
  if (!stat.isFile() || stat.size === 0) throw new Error(`${target} 安装包为空`)
  const feed = resolveZhengshuyunUpdateFeed(target).publicUrl
  return { target, extension, feed, file, manifest, prefix: `zhengshuyun-harness/${target}/` }
})

// 较早的 tag 可能更晚打包完成。先检查三个目录，避免旧任务覆盖新版入口。
for (const item of packages) {
  const url = new URL(desktopVersionMetadataFilename, item.feed)
  const response = await fetch(url, {
    headers: { 'cache-control': 'no-cache' },
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  })
  if (response.status === 404) continue
  if (!response.ok) throw new Error(`无法读取 ${item.target} 的发布版本，HTTP ${response.status}`)
  const published = valid((await response.json())?.version)
  if (published === null) throw new Error(`${item.target} 的线上版本清单无效`)
  if (gt(published, version)) throw new Error(`${item.target} 已发布更新的版本 ${published}`)
}

/**
 * 上传单个对象。ossutil 从环境变量读取本次任务的临时凭据。
 * @param {string} file 本地文件路径。
 * @param {string} key OSS 对象路径。
 * @param {string} [downloadName] 浏览器保存安装包时使用的文件名。
 */
function put(file, key, downloadName) {
  execFileSync('ossutil', [
    'api', 'put-object', '--region', 'cn-hangzhou', '--bucket', 'zhengshuyun-assets',
    '--key', key, '--body', `file://${file}`, '--cache-control', 'no-cache',
    ...(downloadName === undefined ? [] : ['--content-disposition', `attachment; filename="${downloadName}"`]),
  ], { stdio: 'inherit' })
}

for (const item of packages) {
  put(item.file, `${item.prefix}latest.${item.extension}`, basename(item.file))
}
for (const item of packages) {
  put(item.manifest, item.prefix + desktopVersionMetadataFilename)
}
