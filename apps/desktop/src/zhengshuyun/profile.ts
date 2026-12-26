/** 整数云桌面版的内置插件初始化和旧版图片插件迁移。 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CORE_SCHEMA, load, Type } from 'js-yaml'
import { PROFILE_PATCH_FILENAME, readProfileManifest, type ProfileManifest } from '@deepseek-ai/dsh-app-boot'
import { writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import { DESKTOP_HOST_PACKAGE } from '../core-package-set.ts'

const ZHENGSHUYUN_BUNDLE = '@zhengshuyun/dsh-brand'
const ZHENGSHUYUN_IMAGE = '@zhengshuyun/dsh-image'
const ZHENGSHUYUN_WEB = '@zhengshuyun/dsh-web'
const LEGACY_IMAGE = '@zhengshuyun/dsh-tool-image'
const INITIAL_OPTIONAL_BUNDLES = [
  '@deepseek-ai/dsh-office-frame-forwarding-bundle',
  '@deepseek-ai/dsh-session-auto-resume',
  '@deepseek-ai/dsh-client-ui-connectors',
  '@deepseek-ai/dsh-experimental-session-search',
  '@deepseek-ai/dsh-experimental-voice-input-bundle',
  '@deepseek-ai/dsh-timeline',
]

function bundled(runtime: string, name: string): boolean {
  return existsSync(join(runtime, 'node_modules', name, 'package.json'))
}

/**
 * @param runtime - 内置运行时目录。
 * @returns 该运行时是否包含整数云品牌插件。
 */
export function hasBundledBrand(runtime: string): boolean {
  return bundled(runtime, ZHENGSHUYUN_BUNDLE)
}

type DesktopProfile = ProfileManifest & {
  zhengshuyunOptionalBundlesInitialized?: boolean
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

/**
 * 在桌面配置锁内补齐品牌和联网插件，为新旧配置各启用一次默认的可选插件。
 * @param dir - 已初始化的桌面配置目录。
 * @param runtime - 内置运行时目录。
 * @param defaultBundles - 配置未声明插件列表时采用的默认列表。
 * @returns 配置及旧版选择器写入完成后返回。
 */
export async function prepareZhengshuyunProfile(dir: string, runtime: string, defaultBundles: readonly string[]): Promise<void> {
  const manifest: DesktopProfile = readProfileManifest('dsh', dir)
  const bundles = [...(manifest.dsh?.profile?.bundles ?? defaultBundles)]
  const addBrand = !bundles.includes(ZHENGSHUYUN_BUNDLE)
  if (addBrand) bundles.push(ZHENGSHUYUN_BUNDLE)

  const declared = (name: string) => Object.hasOwn(manifest.dependencies ?? {}, name)
  // 旧版内置插件停用后只剩初始化标记，手动安装的则还会留下依赖。
  const legacy = manifest.zhengshuyunImageInitialized === true || declared(LEGACY_IMAGE) || bundles.includes(LEGACY_IMAGE)
  const initialized = manifest.zhengshuyunDshImageInitialized === true
  // 单独记录这批插件的初始化状态，避免升级或恢复品牌插件时覆盖后续的停用选择。
  const initializeDefaults = manifest.zhengshuyunOptionalBundlesInitialized !== true
  const defaults = initializeDefaults ? [ZHENGSHUYUN_WEB, ...INITIAL_OPTIONAL_BUNDLES] : [ZHENGSHUYUN_WEB]
  const additions = defaults.filter(name => !bundles.includes(name) && bundled(runtime, name))
  if (additions.length) {
    // 与桌面 Host 一样，把内置默认值放在第三方插件的覆盖项之前。
    const index = bundles.findLastIndex(name => defaultBundles.includes(name) || name === DESKTOP_HOST_PACKAGE) + 1
    bundles.splice(index, 0, ...additions)
  }

  const migrateImage = (!initialized || legacy) && bundled(runtime, ZHENGSHUYUN_IMAGE)
  if (!addBrand && !additions.length && !initializeDefaults && !migrateImage) return

  let selected = bundles
  if (migrateImage) {
    // 新版已有明确选择时优先保留，避免重复升级或回退后重新打开已停用的插件。
    const current = initialized || declared(ZHENGSHUYUN_IMAGE) || bundles.includes(ZHENGSHUYUN_IMAGE)
    const next = current
      ? bundles.filter(name => name !== LEGACY_IMAGE)
      : bundles.map(name => name === LEGACY_IMAGE ? ZHENGSHUYUN_IMAGE : name)
    if (!current && !legacy) next.push(ZHENGSHUYUN_IMAGE)
    selected = next.filter((name, index) => name !== ZHENGSHUYUN_IMAGE || index === next.indexOf(name))
    // 先迁移覆盖项，最后写入初始化标记。中途退出后再次运行不会重复添加插件。
    await migrateImagePatch(dir)
    delete manifest.dependencies?.[LEGACY_IMAGE]
    delete manifest.zhengshuyunImageInitialized
    manifest.zhengshuyunDshImageInitialized = true
  }
  manifest.zhengshuyunOptionalBundlesInitialized = true
  manifest.dsh = { ...manifest.dsh, profile: { ...manifest.dsh?.profile, bundles: selected } }
  await writeFileAtomic(join(dir, 'package.json'), JSON.stringify(manifest, undefined, 2) + '\n', { mode: 0o600 })
}
