/** 发布前核对当前架构的更新清单、下载文件和分块索引。 */
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { load } from 'js-yaml'
import { installerDigest } from '../../apps/desktop/src/updates/release-manifest.ts'

const [directory, tag, target] = process.argv.slice(2)
if (!directory || !/^v\d+\.\d+\.\d+$/u.test(tag) || !['mac-arm64', 'mac-x64', 'win-x64'].includes(target)) {
  throw new Error('需要提供桌面产物目录、正式版标签和目标架构')
}
const version = tag.slice(1)
const stem = `zhengshuyun-harness-${version}-${target}`
const windows = target === 'win-x64'
const payload = `${stem}.${windows ? 'exe' : 'zip'}`
const channel = windows ? 'stable.yml' : 'stable-mac.yml'
const metadata = load(await readFile(join(directory, channel), 'utf8'))
const entry = metadata?.files?.[0]
if (metadata?.version !== version || metadata.path !== payload || !Array.isArray(metadata.files)
  || metadata.files.length !== 1 || entry?.url !== payload) {
  throw new Error(`${channel} 必须指向 ${payload}`)
}
const { size, sha512 } = await installerDigest(join(directory, payload))
if (size === 0 || entry.size !== size || entry.sha512 !== sha512 || metadata.sha512 !== sha512) {
  throw new Error(`${payload} 大小或 SHA-512 与 ${channel} 不一致`)
}
const required = [`${payload}.blockmap`]
if (!windows) required.push(`${stem}.dmg`)
for (const name of required) {
  const file = await stat(join(directory, name))
  if (!file.isFile() || !file.size) throw new Error(`缺少有效的 ${name}`)
}
console.log(`${target} 更新包与 ${channel} 一致`)
