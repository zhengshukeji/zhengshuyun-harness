/** 只在发布任务中签署已打包的产物，私钥不传给打包程序和 OSS 命令。 */
import { createPrivateKey, sign } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { installerDigest, releasePayload, verifyRelease } from '../../apps/desktop/src/updates/release-manifest.ts'

const [directory, tag, target] = process.argv.slice(2)
const pem = process.env.ZHENGSHUYUN_UPDATE_PRIVATE_KEY
if (!pem) throw new Error('缺少整数云桌面更新签名密钥')
const key = createPrivateKey(pem)
if (key.asymmetricKeyType !== 'ed25519') throw new Error('更新密钥必须为 Ed25519')
if (!['win-x64', 'mac-arm64', 'mac-x64'].includes(target) || !/^v\d+\.\d+\.\d+$/u.test(tag)) {
  throw new Error('无效的发布标签或平台')
}
const path = join(directory, 'version.json')
const { version, releaseNotes } = JSON.parse(await readFile(path, 'utf8'))
if (tag !== `v${version}`) throw new Error('清单与发布标签不符')
const windows = target === 'win-x64'
// 旧客户端只接受带 -unsigned 的文件名，清单仍签署同一份已签名安装包 的摘要。
const filename = `zhengshuyun-harness-${version}-${target}-unsigned.${windows ? 'exe' : 'dmg'}`
const installer = `zhengshuyun-harness-${version}-${target}.${windows ? 'exe' : 'dmg'}`
const fields = {
  version, releaseNotes, platform: windows ? 'win32' : 'darwin', arch: target === 'mac-arm64' ? 'arm64' : 'x64',
  filename, ...await installerDigest(join(directory, installer)),
}
const signature = sign(null, releasePayload(fields), key).toString('base64')
const manifest = verifyRelease({ ...fields, signature }, target)
if (!manifest) throw new Error('更新清单无效或签名与客户端公钥不匹配')
await writeFile(path, JSON.stringify(manifest) + '\n')
