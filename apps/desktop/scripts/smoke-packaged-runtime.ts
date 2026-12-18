/** Validate the assembled application, including native Office conversion outside ASAR. */
import { readFile } from 'node:fs/promises'
import { load } from 'js-yaml'
import { dirname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { desktopArtifactOutput, resolveDesktopBuildTarget, resolveDesktopTargetBuildPaths, unpackedDesktopPaths } from './desktop-build-paths.mjs'
import { readDesktopRuntime, verifyDesktopRuntime } from '../src/runtime-tree.ts'
import { verifyWindowsCode } from './windows-runtime-signature.mjs'
import { smokePreparedRuntime } from './smoke-prepared-runtime.ts'
import { resolveDesktopPackageTarget } from './package-target.ts'
import { resolveDesktopBrand, resolveZhengshuyunUpdateFeed } from '../../../zhengshuyun/dsh-brand/desktop-build.mjs'

const paths = resolveDesktopTargetBuildPaths()
const { values } = parseArgs({
  options: {
    unsigned: { type: 'boolean', default: false },
    dir: { type: 'boolean', default: false },
    'skip-notarization': { type: 'boolean', default: false },
  },
  allowPositionals: false,
})
const target = resolveDesktopBuildTarget()
const windows = target === 'win-x64'
const name = resolveDesktopBrand(process.env)?.name
const artifacts = desktopArtifactOutput(paths, { unsigned: values.unsigned, skipNotarization: values['skip-notarization'] }).directory
const { executable, resources } = unpackedDesktopPaths(artifacts, target, name)
const descriptor = await verifyDesktopRuntime(paths.dsh, readDesktopRuntime(paths.dsh).release.version,
  resolveDesktopPackageTarget(target))
// electron-builder 只为安装器目标写入更新配置，目录构建仍需检查运行时。
if (windows && !values.dir && name !== undefined) {
  const feed = resolveZhengshuyunUpdateFeed(target)
  const config = load(await readFile(join(resources, 'app-update.yml'), 'utf8'))
  if (!config || typeof config !== 'object' || !('provider' in config) || config.provider !== 'generic'
    || !('url' in config) || config.url !== feed.publicUrl || !('channel' in config) || config.channel !== feed.channel
    || !('updaterCacheDirName' in config) || config.updaterCacheDirName !== feed.updaterCacheDirName) {
    throw new Error('整数云 Windows 安装包内的更新源或缓存目录不匹配')
  }
  if (!values.unsigned && (!('publisherName' in config) || !Array.isArray(config.publisherName)
    || config.publisherName.length !== 1 || !config.publisherName[0])) {
    throw new Error('整数云 Windows 更新配置缺少唯一的签名发布者')
  }
}
if (windows && !values.unsigned) await verifyWindowsCode(dirname(executable))
await smokePreparedRuntime(join(resources, 'app.asar', 'dsh'), executable, join(resources, 'runtime'), descriptor)
