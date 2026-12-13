/** 仅在桌面打包任务中使用临时用户目录检查已装配的品牌命令和 Host。 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { desktopTargetBuildPaths } from '../../apps/desktop/scripts/desktop-build-paths.mjs'
import { DesktopHostProcess } from '../../apps/desktop/src/host-process.ts'
import { resolveDesktopPaths } from '../../apps/desktop/src/paths.ts'
import { DesktopProjectManager } from '../../apps/desktop/src/project-manager.ts'
import { desktopBrand } from './desktop-build.mjs'

const { TARGET: target } = process.env
if (process.env.DSH_DESKTOP_BRAND !== desktopBrand.id || !['mac-arm64', 'win-x64'].includes(target)) {
  throw new Error('需要整数云 Mac 或 Windows 打包产物')
}
const { unsignedArtifacts, dsh } = desktopTargetBuildPaths(target)
const windows = target === 'win-x64'
const app = windows ? join(unsignedArtifacts, 'win-unpacked')
  : join(unsignedArtifacts, target, desktopBrand.name + '.app', 'Contents')
const resources = join(app, windows ? 'resources' : 'Resources')
const executable = windows ? join(app, desktopBrand.name + '.exe') : join(app, 'MacOS', desktopBrand.name)
const runtime = join(resources, 'runtime')
const bin = join(runtime, 'cli', 'bin')
const home = mkdtempSync(join(tmpdir(), 'zhengshuyun-package-'))
const defaultHome = join(home, desktopBrand.homeDirectoryName)
const paths = resolveDesktopPaths(defaultHome)
const environment = {
  ...process.env, HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home, NODE_OPTIONS: '',
  NARB_NATIVE_CACHE_DIR: join(home, 'native'), DSH_ZHENGSHUYUN_PACKAGED: '1',
}
delete environment.DSH_HOME
const host = new DesktopHostProcess(executable, join(resources, 'app.asar', 'dsh'), paths.profile, {
  environment: { ...environment, DSH_HOME: defaultHome },
  primaryRuntime: join(runtime, 'primary-runtime'),
  packageManager: { pnpm: join(runtime, 'primary-runtime', 'dependencies', 'pnpm', 'bin', 'pnpm.mjs'), nodeBin: join(runtime, 'bin') },
})
let timer
try {
  const link = join(home, 'dsh')
  if (!windows) symlinkSync(join(bin, 'dsh'), link)
  for (const custom of [undefined, join(home, 'custom home')]) {
    const env = custom ? { ...environment, DSH_HOME: custom } : environment
    const args = ['plugin', '--profile', 'web', 'version-exemptions']
    if (windows) execFileSync('cmd.exe', ['/d', '/c', 'dsh.cmd', ...args], { cwd: bin, env, timeout: 60_000 })
    else execFileSync(link, args, { cwd: home, env, timeout: 60_000 })
    if (!existsSync(join(custom ?? defaultHome, 'profiles', 'web', 'package.json'))) throw new Error('dsh 数据目录错误')
  }
  // Node 读取打包前的同一份运行时清单，实际 Host 从安装包内的 ASAR 启动。
  await new DesktopProjectManager(paths, { dsh }).applyRelease()
  writeFileSync(join(paths.profile, 'cordis.patch.yml'), '- id: webserver\n  config:\n    host: 127.0.0.1\n    port: 0\n')
  const ready = await Promise.race([host.start(), new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('整数云 Host 启动超时')), 120_000)
  })])
  const response = await fetch(new URL('/api/zhengshuyun/account?models', ready.url), {
    headers: { cookie: ready.authenticationCookie }, signal: AbortSignal.timeout(10_000), redirect: 'error',
  })
  if (!response.ok || (await response.json()).status !== 'signed-out') throw new Error('安装包未加载整数云账号插件')
} finally {
  clearTimeout(timer)
  try { await host.stop() } finally { await rm(home, { recursive: true, force: true, maxRetries: 5 }) }
}
