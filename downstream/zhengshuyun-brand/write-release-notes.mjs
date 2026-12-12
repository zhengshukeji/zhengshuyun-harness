/** 只提取当前安装包对应的版本，避免把上一版的日志展示给用户。 */
import { readFileSync, writeFileSync } from 'node:fs'

const manifestPath = process.argv[2]
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const changelog = readFileSync(new URL('../../CHANGELOG.md', import.meta.url), 'utf8')
const releaseNotes = []
let inRelease = false
for (const line of changelog.split(/\r?\n/u)) {
  if (line.startsWith('## ')) {
    if (inRelease) break
    inRelease = line.trim() === `## v${manifest.version}`
  }
  if (!inRelease || !line.startsWith('- ')) continue
  // 弹窗只展示纯文本，仓库相对链接保留标题。
  const note = line.slice(2).replace(/\[([^\]]+)\]\([^)]+\)/gu, '$1').replaceAll('`', '').trim()
  if (note) releaseNotes.push(note)
}
writeFileSync(manifestPath, JSON.stringify({ ...manifest, releaseNotes }) + '\n')
