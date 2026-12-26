/** 打包时向稳定通道写入纯文本更新说明，发布前按同一标签重新校验。 */
import { createHash } from 'node:crypto'
import { open, readFile, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { dump, load } from 'js-yaml'

/**
 * @param path - 本机安装包路径。
 * @returns 从同一文件描述符读取的长度和 electron-updater 所需的 Base64 摘要。
 */
async function installerDigest(path) {
  const file = await open(path, 'r')
  try {
    const hash = createHash('sha512')
    let size = 0
    const buffer = Buffer.allocUnsafe(1024 * 1024)
    for (;;) {
      const { bytesRead } = await file.read(buffer)
      if (bytesRead === 0) break
      hash.update(buffer.subarray(0, bytesRead))
      size += bytesRead
    }
    return { size, sha512: hash.digest('base64') }
  } finally {
    await file.close()
  }
}

const [directory, tag, target, mode] = process.argv.slice(2)
if (!directory || !/^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u.test(tag)
  || !['mac-arm64', 'mac-x64', 'win-x64'].includes(target) || (mode !== undefined && mode !== '--prepare')) {
  throw new Error('需要提供桌面产物目录、正式版标签和目标架构，可选 --prepare 写入更新说明')
}
const changelog = await readFile(new URL('../../CHANGELOG.md', import.meta.url), 'utf8')
const sections = changelog.split(/^##[ \t]+/mu).slice(1).filter(section => section.split('\n', 1)[0].trim() === tag)
if (sections.length !== 1) throw new Error(`CHANGELOG.md 必须有且只有一个 ## ${tag} 章节`)
const releaseNotes = sections[0].split(/\r?\n/u)
  .filter(line => line.startsWith('- '))
  .map(line => line.slice(2).replace(/\[([^\]]+)\]\([^)]+\)/gu, '$1').replaceAll('`', '').trim())
  .filter(Boolean).join('\n')
if (!releaseNotes) throw new Error(`CHANGELOG.md 的 ${tag} 缺少以 "- " 开头的更新说明`)

const version = tag.slice(1)
const stem = `zhengshuyun-harness-${version}-${target}`
const windows = target === 'win-x64'
const payload = `${stem}.${windows ? 'exe' : 'zip'}`
const channel = windows ? 'stable.yml' : 'stable-mac.yml'
const path = join(directory, channel)
const metadata = load(await readFile(path, 'utf8'))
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
if (mode === '--prepare') {
  await writeFile(path, dump({ ...metadata, releaseNotes }, { lineWidth: -1 }))
} else if (metadata.releaseNotes !== releaseNotes) {
  throw new Error(`${channel} 的更新说明与 CHANGELOG.md 的 ${tag} 不一致`)
}
console.log(`${target} 更新包和 ${tag} 更新说明已核对：${channel}`)
