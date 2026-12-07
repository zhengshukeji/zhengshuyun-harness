/** 将指定平台的试装包发布到整数云 OSS，安装包上传成功后更新该平台的版本清单。 */

import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gt, valid } from 'semver'
import { desktopVersionMetadataFilename, resolveZhengshuyunUpdateFeed } from './desktop-build.mjs'

const [directory, tag, target] = process.argv.slice(2)
const version = tag?.startsWith('v') ? valid(tag.slice(1)) : null
if (!directory || !version || tag !== `v${version}`) {
  throw new Error('需要提供 Actions 产物目录和格式为 v<版本号> 的 tag')
}
if (target !== 'mac-arm64' && target !== 'mac-x64' && target !== 'win-x64') {
  throw new Error('发布平台必须是 mac-arm64、mac-x64 或 win-x64')
}

const manifest = join(directory, desktopVersionMetadataFilename)
if (JSON.parse(readFileSync(manifest, 'utf8'))?.version !== version) {
  throw new Error(`${target} 安装包版本与 tag ${tag} 不一致`)
}
const extension = target === 'win-x64' ? 'exe' : 'dmg'
const filename = `zhengshuyun-harness-${version}-${target}-unsigned.${extension}`
const installer = join(directory, filename)
const stat = statSync(installer)
if (!stat.isFile() || stat.size === 0) throw new Error(`${target} 安装包为空`)

// 同一平台的发布串行执行，延迟完成的旧标签不能覆盖新版下载入口。
const url = new URL(desktopVersionMetadataFilename, resolveZhengshuyunUpdateFeed(target).publicUrl)
const response = await fetch(url, {
  headers: { 'cache-control': 'no-cache' },
  redirect: 'error',
  signal: AbortSignal.timeout(15_000),
})
if (response.status !== 404) {
  if (!response.ok) throw new Error(`无法读取 ${target} 的发布版本，HTTP ${response.status}`)
  const published = valid((await response.json())?.version)
  if (published === null) throw new Error(`${target} 的线上版本清单无效`)
  if (gt(published, version)) throw new Error(`${target} 已发布更新的版本 ${published}`)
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

const prefix = `zhengshuyun-harness/${target}/`
put(installer, `${prefix}latest.${extension}`, filename)
put(manifest, prefix + desktopVersionMetadataFilename)
