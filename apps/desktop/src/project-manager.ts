/** Desktop profile initialization and native recovery. */

import {
  existsSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  realpathSync,
  closeSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
  writeSync,
} from 'node:fs'
import { join } from 'node:path'
import { CORE_SCHEMA, load, Type } from 'js-yaml'
import {
  DESKTOP_HOST_PACKAGE,
  desktopCorePackageOverrides,
  verifyDesktopCorePackageSet,
} from './core-package-set.ts'
import type { DesktopPaths } from './paths.ts'
import type { DesktopRelease } from './release.ts'
import { readDesktopRuntime } from './runtime-tree.ts'
import {
  initProfile, PROFILE_PATCH_FILENAME, readProfileManifest, writeProfileBundles,
  removeLinkProjections, sanitizeProfile, type ProfileManifest,
} from '@deepseek-ai/dsh-app-boot'
import { writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import { PROFILE_TEMPLATES, type ProfileTemplate } from '@deepseek-ai/dsh-official-bundles'

const PROJECT_NAME = '@deepseek-ai/dsh-desktop-runtime'
const DSH_PACKAGE = '@deepseek-ai/dsh'
const CORE_BUILD_PACKAGE = '@deepseek-ai/dsh-subprocess-local'
const ZHENGSHUYUN_BUNDLE = '@zhengshuyun/dsh-brand'
const ZHENGSHUYUN_IMAGE = '@zhengshuyun/dsh-image'
const LEGACY_IMAGE = '@zhengshuyun/dsh-tool-image'
const WEB_PROFILE = PROFILE_TEMPLATES.web as ProfileTemplate
const DESKTOP_BUNDLES = [...WEB_PROFILE.bundles, DESKTOP_HOST_PACKAGE]
const WORKSPACE_SETTINGS = 'nodeLinker: hoisted\nautoInstallPeers: false\n'
function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, undefined, 2)}\n`, { mode: 0o600 })
}

function workspaceFile(overrides: Readonly<Record<string, string>> = {}): string {
  const entries = Object.entries(overrides).sort(([left], [right]) => left.localeCompare(right))
  const overrideSection = entries.length === 0
    ? ''
    : `overrides:\n${entries.map(([name, spec]) => `  ${JSON.stringify(name)}: ${JSON.stringify(spec)}`).join('\n')}\n`
  if (entries.length === 0) return `packages:\n  - .\n\n${WORKSPACE_SETTINGS}`
  const coreBuildSpec = overrides[CORE_BUILD_PACKAGE]
  const coreBuildKey = coreBuildSpec === undefined
    ? CORE_BUILD_PACKAGE
    : `${CORE_BUILD_PACKAGE}@${coreBuildSpec.replace('file:./', 'file:')}`
  return `packages:\n  - .\n\n${overrideSection}${WORKSPACE_SETTINGS}allowBuilds:\n  node-pty: true\n  koffi: true\n  fs-ext: true\n  ${JSON.stringify(coreBuildKey)}: true\n  '@google/genai': false\n  protobufjs: false\n  node-addon-require-builtin: false\n`
}

function migrateProfileSettings(projectDir: string): void {
  const path = join(projectDir, 'pnpm-workspace.yaml')
  if (!existsSync(path)) return
  const legacy = `packages:\n  - .\n\n${WORKSPACE_SETTINGS}strictDepBuilds: true\nallowBuilds:\n  node-pty: true\n  koffi: true\n  fs-ext: true\n  "${CORE_BUILD_PACKAGE}": true\n  '@google/genai': false\n  protobufjs: false\n  node-addon-require-builtin: false\n`
  if (readFileSync(path, 'utf8').replaceAll('\r\n', '\n') === legacy) {
    writeFileSync(path, workspaceFile())
  }
}

type DesktopProfile = ProfileManifest & {
  zhengshuyunImageInitialized?: boolean
  zhengshuyunDshImageInitialized?: boolean
}

/** 只改桌面配置里的图片插件选择器，保留其余插件、注释及 !!js 表达式的原文。 */
async function migrateImagePatch(dir: string): Promise<void> {
  const path = join(dir, PROFILE_PATCH_FILENAME)
  const source = readFileSync(path, 'utf8')
  if (!source.includes('tool-image')) return

  // 只定位选择器的标量值，避免重新序列化用户的整份 YAML 或改到其他插件的 config。
  type Edit = { start: number; end: number; value: string }
  const edits = new Map<object, Edit[]>()
  const stack: { start: number; key?: unknown; fields: Edit[] }[] = []
  const offset = source.startsWith('\uFEFF') ? 1 : 0
  const patches: unknown = load(source, {
    filename: path,
    schema: CORE_SCHEMA.extend([new Type('tag:yaml.org,2002:js', { kind: 'scalar' })]),
    listener(event, state) {
      if (event === 'open') {
        stack.push({ start: state.position + offset, fields: [] })
        return
      }
      const node = stack.pop()
      if (!node) return
      const value: unknown = state.result
      if (state.kind === 'mapping' && value && typeof value === 'object' && node.fields.length) {
        edits.set(value, node.fields)
      }
      const parent = stack.at(-1)
      if (!parent) return
      if (!('key' in parent)) {
        parent.key = value
        return
      }
      const key = parent.key
      delete parent.key
      if (!((key === 'id' && value === 'tool-image') || (key === 'name' && value === LEGACY_IMAGE))) return
      const raw = source.slice(node.start, state.position + offset)
      const index = raw.lastIndexOf(value)
      if (index < 0) return
      const start = node.start + index
      parent.fields.push({ start, end: start + value.length, value: key === 'id' ? 'dsh-image' : ZHENGSHUYUN_IMAGE })
    },
  })
  if (!Array.isArray(patches)) return
  const replacements: Edit[] = []
  for (const row of patches as unknown[]) {
    if (!row || typeof row !== 'object' || 'insert' in row || !('id' in row) || row.id !== 'tool-image') continue
    if ('name' in row && row.name !== LEGACY_IMAGE) continue
    replacements.push(...edits.get(row) ?? [])
    edits.delete(row)
  }
  let updated = source
  for (const edit of replacements.reverse()) updated = updated.slice(0, edit.start) + edit.value + updated.slice(edit.end)
  if (updated !== source) await writeFileAtomic(path, updated, { mode: 0o600 })
}

/** 旧版内置插件停用后只剩初始化标记，手动安装的则还会留下依赖。 */
async function prepareZhengshuyunProfile(dir: string, runtime: string): Promise<void> {
  const manifest: DesktopProfile = readProfileManifest('dsh', dir)
  const bundles = [...(manifest.dsh?.profile?.bundles ?? WEB_PROFILE.bundles)]
  const addBrand = !bundles.includes(ZHENGSHUYUN_BUNDLE)
  if (addBrand) bundles.push(ZHENGSHUYUN_BUNDLE)

  const declared = (name: string) => Object.hasOwn(manifest.dependencies ?? {}, name)
  const legacy = manifest.zhengshuyunImageInitialized === true || declared(LEGACY_IMAGE) || bundles.includes(LEGACY_IMAGE)
  const initialized = manifest.zhengshuyunDshImageInitialized === true
  if ((initialized && !legacy) || !existsSync(join(runtime, 'node_modules', ZHENGSHUYUN_IMAGE, 'package.json'))) {
    if (addBrand) writeProfileBundles(dir, manifest, bundles)
    return
  }

  // 新版已有明确选择时优先保留，避免重复升级或回退后重新打开已停用的插件。
  const current = initialized || declared(ZHENGSHUYUN_IMAGE) || bundles.includes(ZHENGSHUYUN_IMAGE)
  const next = current
    ? bundles.filter(name => name !== LEGACY_IMAGE)
    : bundles.map(name => name === LEGACY_IMAGE ? ZHENGSHUYUN_IMAGE : name)
  if (!current && !legacy) next.push(ZHENGSHUYUN_IMAGE)
  const selected = next.filter((name, index) => name !== ZHENGSHUYUN_IMAGE || index === next.indexOf(name))
  // 先迁移覆盖项，最后写入初始化标记。中途退出后再次运行不会重复添加插件。
  await migrateImagePatch(dir)
  delete manifest.dependencies?.[LEGACY_IMAGE]
  delete manifest.zhengshuyunImageInitialized
  manifest.zhengshuyunDshImageInitialized = true
  manifest.dsh = { ...manifest.dsh, profile: { ...manifest.dsh?.profile, bundles: selected } }
  await writeFileAtomic(join(dir, 'package.json'), JSON.stringify(manifest, undefined, 2) + '\n', { mode: 0o600 })
}

/** Initializes the Desktop profile and disables third-party bundles during recovery. */
export class DesktopProjectManager {
  /**
   * @param paths - Electron-owned package state and reserved desktop profile paths.
   * @param runtime - location of the bundled application runtime.
   */
  constructor(
    readonly paths: DesktopPaths,
    readonly runtime: { readonly dsh: string },
  ) {}

  /** @returns 安装包是否内置整数云品牌插件。 */
  get hasBundledZhengshuyun(): boolean {
    return existsSync(join(this.runtime.dsh, 'node_modules', ZHENGSHUYUN_BUNDLE, 'package.json'))
  }

  /**
   * Back up the profile patch and disable third-party bundles without loading application resources.
   * The caller must stop the Host first.
   * @returns Backup path after the locked profile write, or undefined if the patch was absent.
   */
  async disableAllPlugins(): Promise<string | undefined> {
    return this.withLock(() => sanitizeProfile('dsh', this.paths.profile, DESKTOP_BUNDLES))
  }

  /**
   * Load application metadata and prepare the external plugin profile without installing packages.
   */
  async applyRelease(): Promise<void> {
    await this.withLock(async () => {
      // Validation only: an unreadable or mismatched runtime descriptor stops preparation before the Host starts.
      readDesktopRuntime(this.runtime.dsh)
      migrateProfileSettings(this.paths.profile)
      createPluginProfile(this.paths.profile)
      if (this.hasBundledZhengshuyun) await prepareZhengshuyunProfile(this.paths.profile, this.runtime.dsh)
      removeLinkProjections(this.paths.profile)
    })
  }

  private async withLock<T>(operation: () => T | Promise<T>): Promise<T> {
    mkdirSync(this.paths.profile, { recursive: true, mode: 0o700 })
    const lockPath = join(realpathSync(this.paths.profile), 'lock')
    let descriptor: number
    try {
      descriptor = openSync(lockPath, 'wx', 0o600)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        const lock = lstatSync(lockPath)
        if (lock.isSymbolicLink() || !lock.isFile()) {
          throw new Error('desktop project: profile lock is not a regular file')
        }
        const owner = Number.parseInt(readFileSync(lockPath, 'utf8').trim(), 10)
        let active = !Number.isSafeInteger(owner) || owner <= 0
        if (!active) {
          try {
            process.kill(owner, 0)
            active = true
          } catch (signalError) {
            active = (signalError as NodeJS.ErrnoException).code !== 'ESRCH'
          }
        }
        if (active) throw new Error('desktop project: another profile operation is active')
        unlinkSync(lockPath)
        descriptor = openSync(lockPath, 'wx', 0o600)
      } else {
        throw error
      }
    }
    try {
      writeSync(descriptor, `${String(process.pid)}\n`)
      fsyncSync(descriptor)
      return await operation()
    } finally {
      closeSync(descriptor)
      unlinkSync(lockPath)
    }
  }
}

/** Create build-only project metadata for materializing the signed runtime. */
export function createRuntimeProjectMetadata(projectDir: string, release: DesktopRelease): void {
  mkdirSync(projectDir, { recursive: true, mode: 0o700 })
  const packageSet = verifyDesktopCorePackageSet(projectDir, release.version)
  const manifest = {
    name: PROJECT_NAME,
    private: true,
    version: '0.0.0',
    dependencies: desktopCorePackageOverrides(packageSet),
    dsh: { profile: { bundles: [...DESKTOP_BUNDLES] } },
  }
  writeJson(join(projectDir, 'package.json'), manifest)
  writeFileSync(
    join(projectDir, 'pnpm-workspace.yaml'),
    workspaceFile(desktopCorePackageOverrides(packageSet)),
    { mode: 0o600 },
  )
}

/**
 * Create metadata for the unpackaged development project that links the current workspace.
 * @param projectDir - Disposable development profile directory.
 * @param release - Release identity shared by the linked CLI package and Electron shell.
 */
export function createDevelopmentProjectMetadata(projectDir: string, release: DesktopRelease): void {
  mkdirSync(projectDir, { recursive: true, mode: 0o700 })
  const manifest = {
    name: PROJECT_NAME,
    private: true,
    version: '0.0.0',
    dependencies: {
      [DSH_PACKAGE]: release.version,
      [DESKTOP_HOST_PACKAGE]: release.version,
    },
    dsh: { profile: { bundles: [...DESKTOP_BUNDLES] } },
  }
  writeJson(join(projectDir, 'package.json'), manifest)
  writeFileSync(join(projectDir, 'pnpm-workspace.yaml'), workspaceFile(), { mode: 0o600 })
}

/** Initialize the desktop profile and retain its private bundle in existing compositions. */
export function createPluginProfile(projectDir: string): void {
  initProfile(projectDir, DESKTOP_BUNDLES)
  const manifest = readProfileManifest('dsh', projectDir)
  const bundles = manifest.dsh?.profile?.bundles ?? []
  if (bundles.includes(DESKTOP_HOST_PACKAGE)) return
  const hostIndex = bundles.findLastIndex(name => WEB_PROFILE.bundles.includes(name)) + 1
  writeProfileBundles(projectDir, manifest, [
    ...bundles.slice(0, hostIndex), DESKTOP_HOST_PACKAGE, ...bundles.slice(hostIndex),
  ])
}
