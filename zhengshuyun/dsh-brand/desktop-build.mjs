/** 整数云桌面构建使用的品牌配置。 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { appName, appProtocol, desktopReleaseRoot } from './identity.mjs'

export const desktopBrand = Object.freeze({
  id: 'zhengshuyun',
  releaseAppId: 'com.zhengshuyun.harness',
  name: appName,
  computerUse: { release: `${appName}电脑控制`, dev: `${appName}电脑控制（开发版）` },
  protocol: appProtocol,
  homeDirectoryName: '.zhengshuyun-harness',
  windowsPackageName: appProtocol,
  // 固定 1.3.2 的 NSIS 卸载注册表项，避免改用正式应用 ID 后出现第二条记录。
  windowsInstallerGuid: 'c745ea2d-8397-55ec-9b71-bd8fc9024726',
  windowsCommandOwnerKey: 'Software\\ZhengshuyunHarness\\Command',
  bundles: [
    { packageName: '@zhengshuyun/dsh-brand', directory: import.meta.dirname },
    { packageName: '@zhengshuyun/dsh-image', directory: join(import.meta.dirname, '../dsh-image/') },
    { packageName: '@zhengshuyun/dsh-web', directory: join(import.meta.dirname, '../dsh-web/') },
  ],
  icon: join(import.meta.dirname, 'macos/dock.icns'),
  windowsIcon: join(import.meta.dirname, 'windows/icon.png'),
})

/**
 * @param {string} text 内置产品文案。
 * @returns 替换产品名后的文案，去掉汉字与原英文名称间的空格。
 */
export function desktopProductText(text) {
  return text.replace(/(?:(?<=\p{Script=Han}) )?(?:DeepSeek Harness|\bDSH\b)(?: (?=\p{Script=Han}))?/gu, () => desktopBrand.name)
}

/** @param {'mac-arm64' | 'mac-x64' | 'win-x64' | 'win-arm64'} target 桌面发布目标。 @returns {{ publicUrl: string, channel: 'stable', updaterCacheDirName: string }} 整数云的稳定更新源及独立缓存目录。 */
export function resolveZhengshuyunUpdateFeed(target) {
  return {
    publicUrl: `${desktopReleaseRoot}${target}/`,
    channel: 'stable',
    updaterCacheDirName: 'zhengshuyun-harness-updater',
  }
}

/** @param {NodeJS.ProcessEnv} env 构建环境。 @returns {typeof desktopBrand | undefined} 已选择的品牌。 */
export function resolveDesktopBrand(env) {
  const name = env.DSH_DESKTOP_BRAND
  if (name === undefined) return undefined
  if (name !== desktopBrand.id) throw new Error(`desktop package: unknown DSH_DESKTOP_BRAND ${name}`)
  return desktopBrand
}

/**
 * @param {import('../../apps/desktop/scripts/installer-locales.mjs').InstallerLocale[]} locales - 已通过校验的安装器语言包。
 * @param {typeof desktopBrand | undefined} brand - 本次构建选用的品牌。
 * @returns 替换产品名后的文案，交给上游统一转义并生成 NSIS 文件。
 */
export function withInstallerBrand(locales, brand) {
  if (brand === undefined) return locales
  return locales.map(locale => ({
    ...locale,
    strings: Object.fromEntries(Object.entries(locale.strings).map(([key, text]) =>
      [key, text.replaceAll('DeepSeek Harness', brand.name)])),
  }))
}

/**
 * @param {NodeJS.ProcessEnv} env 构建环境。
 * @param {'release' | 'dev'} variant 安装版或源码开发版。
 * @returns {string[]} 在签名前写入辅助应用的名称、正式版标识和图标。开发版标识由原生构建追加 .dev。
 */
export function macosComputerUseArgs(env, variant) {
  const brand = resolveDesktopBrand(env)
  return brand ? ['--brand', brand.computerUse[variant], `${brand.releaseAppId}.computer-use`, brand.icon] : []
}

function buildClient(directory) {
  execFileSync(process.execPath, [join(import.meta.dirname, 'build-client.mjs'), directory], { stdio: 'inherit' })
  return join(directory, 'lib/client.js')
}

/** @returns {string} 从当前源码构建的整数云客户端入口路径。 */
export function buildDesktopBrandClient() {
  return buildClient(import.meta.dirname)
}

/**
 * 开发版和安装包共用客户端构建及插件清单。
 * @param {{ dependencies?: Record<string, string> }} manifest - 需要解析整数云插件的桌面 CLI 清单。
 * @returns 含品牌插件依赖的清单。
 */
export function withDesktopBrandDependency(manifest) {
  const dependencies = { ...manifest.dependencies }
  for (const { directory, packageName } of desktopBrand.bundles) {
    const { name, version, dsh } = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'))
    if (name !== packageName) throw new Error(`桌面内置插件名称不匹配：期望 ${packageName}，实际 ${name}`)
    if (dsh.client) buildClient(directory)
    dependencies[name] = version
  }
  return { ...manifest, dependencies }
}

// 只改当前构建目标已复制的脚本，沿用原脚本的符号链接解析、参数传递和 CLI 入口。
function stageLauncher(bin) {
  const windows = existsSync(join(bin, 'dsh.cmd'))
  const launcher = join(bin, windows ? 'dsh.cmd' : 'dsh')
  const source = readFileSync(launcher, 'utf8')
  const { name, homeDirectoryName } = desktopBrand
  const original = windows ? 'DeepSeek Harness.exe' : '/MacOS/DeepSeek Harness'
  const executable = windows ? `${name}.exe` : `/MacOS/${name}`
  if (source.includes(executable) && source.includes(homeDirectoryName)) return
  if (!source.includes(original) || !source.includes('ELECTRON_RUN_AS_NODE=1')) {
    throw new Error(`桌面启动脚本已变更，请检查 ${launcher}`)
  }
  const branded = source.replace(original, executable)
  if (!windows) {
    writeFileSync(launcher, branded.replace('ELECTRON_RUN_AS_NODE=1',
      `export DSH_HOME="\${DSH_HOME:-$HOME/${homeDirectoryName}}"\nELECTRON_RUN_AS_NODE=1`))
    return
  }
  // cmd 按当前代码页读取批处理文件，执行中文文件名后恢复调用方的代码页。
  const command = branded.replace(/\r?\n/gu, '\r\n')
    .replace('set "ELECTRON_RUN_AS_NODE=1"', [
      `if not defined DSH_HOME set "DSH_HOME=%USERPROFILE%\\${homeDirectoryName}"`,
      'set "ELECTRON_RUN_AS_NODE=1"',
      'for /f "tokens=2 delims=:" %%p in (\'chcp\') do set "dsh_cp=%%p"',
      'chcp 65001 >nul',
    ].join('\r\n'))
    .replace('exit /b %errorlevel%', 'set "dsh_exit=%errorlevel%"\r\nchcp %dsh_cp% >nul\r\nexit /b %dsh_exit%')
  writeFileSync(launcher, command)
}

/**
 * @param {string} modules 桌面运行时的 node_modules 目录。
 * @param {{ platform: string, arch: 'arm64' | 'x64' }} target 目标平台和架构。
 */
export function stageDesktopBrand(modules, target) {
  stageLauncher(join(modules, '..', '..', 'runtime', 'cli', 'bin'))
  // 插件详情从安装包中的语言文件读取，不经过界面打包。
  for (const file of globSync('@deepseek-ai/dsh-{experimental-inspector-profile,llm-pi-ai}/locale/*.json', { cwd: modules })) {
    const path = join(modules, file)
    const locale = JSON.parse(readFileSync(path, 'utf8'))
    const description = locale.meta?.description
    if (!description) continue
    locale.meta.description = desktopProductText(description)
    writeFileSync(path, `${JSON.stringify(locale, undefined, 2)}\n`)
  }
  // 无签名安装包不走官方公证流水线。直接编译到当前安装包，避免覆盖源码目录里的签名版本。
  if (target.platform === 'darwin' && process.env.DSH_DESKTOP_UNSIGNED === '1') {
    const build = join(import.meta.dirname, '../../packages/computer-use/cua-macos/native/build_app.py')
    const output = join(modules, '@deepseek-ai/dsh-cua-macos/native/bin', `darwin-${target.arch}`)
    execFileSync('/usr/bin/xcrun', ['python3', build, '--arch', target.arch === 'x64' ? 'x86_64' : 'arm64',
      '--output-directory', output, ...macosComputerUseArgs(process.env, 'release')], { stdio: 'inherit' })
  }
  const cliManifest = join(modules, '@deepseek-ai', 'dsh', 'package.json')
  const configured = withDesktopBrandDependency(JSON.parse(readFileSync(cliManifest, 'utf8')))
  for (const { directory, packageName } of desktopBrand.bundles) {
    const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'))
    for (const file of ['package.json', ...manifest.files]) {
      const target = join(modules, packageName, file)
      mkdirSync(dirname(target), { recursive: true })
      copyFileSync(join(directory, file), target)
    }
  }
  writeFileSync(cliManifest, `${JSON.stringify(configured, undefined, 2)}\n`)
}
