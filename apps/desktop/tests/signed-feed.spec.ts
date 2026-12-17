/** 使用真实 NSIS 缓存和临时签名验证整数云更新。安装动作始终由测试接管。 */
import { createHash, generateKeyPairSync, sign } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { NsisUpdater } from 'electron-updater/out/NsisUpdater.js'
import { afterEach, expect, it, vi } from 'vitest'
import * as manifests from '../src/updates/release-manifest.ts'
import { SignedDesktopFeed } from '../src/updates/signed-feed.ts'
import { installDesktopUpdateProvider } from '../src/updates/electron-updater/provider.ts'
import { DesktopUpdateCoordinator } from '../src/update-coordinator.ts'

const desktop = vi.hoisted(() => ({
  app: { getPath: vi.fn<() => string>(), quit: vi.fn() }, shell: { openPath: vi.fn(async () => '') },
}))
vi.mock('electron', () => desktop)
vi.mock('node:child_process', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:child_process')>()
  const { promisify } = await import('node:util')
  return { ...original, execFile: Object.assign(vi.fn(), { [promisify.custom]: vi.fn(async () => {}) }) }
})
vi.mock('electron-updater', () => ({ default: { autoUpdater: {} } }))

const keys = generateKeyPairSync('ed25519')
const key = keys.publicKey.export({ type: 'spki', format: 'pem' }).toString()
const version = '1.4.0'
const bytes = Buffer.from('inert installer')
const base = 'https://assets.zhengshuyun.com/zhengshuyun-harness/'
const verify = manifests.verifyRelease

function signed(target: manifests.ReleaseTarget) {
  const windows = target === 'win-x64'
  const fields: Omit<manifests.ReleaseManifest, 'signature'> = {
    version, arch: target === 'mac-arm64' ? 'arm64' : 'x64', platform: windows ? 'win32' : 'darwin',
    filename: `zhengshuyun-harness-${version}-${target}-unsigned.${windows ? 'exe' : 'dmg'}`,
    size: bytes.length, sha512: createHash('sha512').update(bytes).digest('base64'), releaseNotes: ['更新日志'],
  }
  const signature = sign(null, manifests.releasePayload(fields), keys.privateKey).toString('base64')
  return { ...fields, signature }
}

it.each(['win-x64', 'mac-x64', 'mac-arm64'] as const)('binds all %s release fields to the trusted key', (target) => {
  const release = signed(target)
  expect(verify(release, target, key)).toEqual(release)
  expect(verify(release, target)).toBeUndefined()
  expect(verify(release, target === 'win-x64' ? 'mac-x64' : 'win-x64', key)).toBeUndefined()
  for (const field of Object.keys(release)) {
    expect(verify({ ...release, [field]: null }, target, key)).toBeUndefined()
  }
  expect(verify({ ...release, releaseNotes: [] }, target, key)).toBeUndefined()
  expect(verify({ ...release, size: 1 }, target, key)).toBeUndefined()
  expect(verify({ ...release, packages: { x64: {} } }, target, key)).toEqual(release)
})

const dirs: string[] = []
const owners: DesktopUpdateCoordinator[] = []
afterEach(async () => {
  for (const owner of owners.splice(0)) owner.dispose()
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true })
})

async function setup(installed = '1.3.1') {
  const root = await mkdtemp(join(tmpdir(), 'signed-feed-'))
  dirs.push(root)
  const release = signed('win-x64')
  const url = base + 'win-x64/'
  const feed = new SignedDesktopFeed(url + 'version.json', 'win32', 'x64')
  const config = join(root, 'app-update.yml')
  await writeFile(config, `provider: generic\nurl: ${url}\nchannel: stable\nupdaterCacheDirName: test\n`)
  const updater = new NsisUpdater(undefined, {
    version: installed, name: 'test', isPackaged: true, appUpdateConfigPath: config, userDataPath: root,
    baseCachePath: root, whenReady: async () => {}, quit: vi.fn(), relaunch: vi.fn(), onQuit: vi.fn(),
  })
  updater.logger = null
  const install = vi.spyOn(updater, 'quitAndInstall').mockImplementation(() => {})
  const download = vi.fn(async (source: URL, path: string) => {
    expect(source.href).toBe(url + release.filename)
    await writeFile(path, bytes)
  })
  Object.assign(updater, { httpExecutor: { download } })
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(release)))
  vi.spyOn(manifests, 'verifyRelease').mockImplementation((input, target) => verify(input, target, key))
  installDesktopUpdateProvider(updater, () => ({
    configVersion: '0', channel: 'stable', channelSource: 'default', clientVersion: installed, bundledDshVersion: '0.3.0',
  }), feed)
  const prepare = vi.fn(async () => true)
  const coordinator = new DesktopUpdateCoordinator(state => state, prepare, updater, () => true,
    () => installed, undefined, 'stable', undefined, undefined, feed)
  owners.push(coordinator)
  return { release, coordinator, updater, prepare, install, download, path: join(root, 'test', 'pending', release.filename) }
}

it('hands a verified full NSIS package off only after confirmation', async () => {
  const { coordinator, updater, prepare, install, download, path } = await setup()
  expect(updater.autoInstallOnAppQuit).toBe(false)
  expect(updater.disableDifferentialDownload).toBe(true)
  expect((await coordinator.check()).phase).toBe('available')
  expect((await coordinator.download(version)).phase).toBe('ready')
  expect(await readFile(path)).toEqual(bytes)
  expect(download).toHaveBeenCalledOnce()
  expect(install).not.toHaveBeenCalled()
  prepare.mockResolvedValueOnce(false)
  expect((await coordinator.install(version)).phase).toBe('ready')
  expect(install).not.toHaveBeenCalled()
  await Promise.all([coordinator.install(version), coordinator.install(version)])
  expect(install).toHaveBeenCalledExactlyOnceWith(true, true)
})

it.each(['cache', 'confirmed'] as const)('rejects substituted bytes at the %s stage', async (stage) => {
  const { coordinator, updater, install, prepare, path, download } = await setup()
  await coordinator.check()
  if (stage === 'cache') {
    await updater.downloadUpdate()
    await writeFile(path, Buffer.alloc(bytes.length))
    expect(await coordinator.download(version)).toMatchObject({ phase: 'error', invalidPackage: true })
    expect(prepare).not.toHaveBeenCalled()
  } else {
    await coordinator.download(version)
    prepare.mockImplementationOnce(async () => {
      await writeFile(path, Buffer.alloc(bytes.length))
      return true
    })
    expect(await coordinator.install(version)).toMatchObject({ phase: 'error', invalidPackage: true })
  }
  expect(download).toHaveBeenCalledOnce()
  expect(install).not.toHaveBeenCalled()
  await expect(readFile(path)).rejects.toMatchObject({ code: 'ENOENT' })
})

it('rejects downgrades and unsigned metadata before downloading', async () => {
  const { coordinator, release, download } = await setup('1.5.0')
  expect((await coordinator.check()).phase).toBe('idle')
  release.signature = ''
  expect(await coordinator.check(true)).toMatchObject({ phase: 'error', invalidPackage: true })
  expect(download).not.toHaveBeenCalled()
})

it('cancels a transfer and can check and download again', async () => {
  const { coordinator, download } = await setup()
  await coordinator.check()
  download.mockImplementationOnce(async () => {
    coordinator.cancelDownload()
    throw new Error('cancelled')
  })
  expect(await coordinator.download(version)).toMatchObject({ phase: 'available', cancelled: true })
  await coordinator.check()
  expect((await coordinator.download(version)).phase).toBe('ready')
})

it.each(['arm64', 'x64'] as const)('opens only the verified %s DMG after consent and a clean stop', async (arch) => {
  const { updater, install } = await setup()
  const directory = await mkdtemp(join(tmpdir(), 'signed-dmg-'))
  dirs.push(directory)
  desktop.app.getPath.mockReturnValue(directory)
  const release = signed(`mac-${arch}`)
  await writeFile(join(directory, release.filename), 'existing')
  const feed = new SignedDesktopFeed(`${base}mac-${arch}/version.json`, 'darwin', arch)
  vi.stubGlobal('fetch', vi.fn(async (url: URL) => url.pathname.endsWith('version.json')
    ? Response.json(release)
    : new Response(bytes, { headers: {
      'content-length': String(bytes.length), 'content-disposition': `attachment; filename="${release.filename}"`,
    } })))
  const prepare = vi.fn(async () => true).mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('stop failed'))
  const coordinator = new DesktopUpdateCoordinator(state => state, prepare, updater, () => false,
    () => '1.3.1', undefined, 'stable', undefined, undefined, feed)
  owners.push(coordinator)
  expect((await coordinator.check()).phase).toBe('available')
  expect((await coordinator.download(version)).phase).toBe('ready')
  expect((await coordinator.install(version)).phase).toBe('ready')
  expect((await coordinator.install(version)).phase).toBe('error')
  expect(desktop.shell.openPath).not.toHaveBeenCalled()
  expect(desktop.app.quit).not.toHaveBeenCalled()
  await coordinator.install(version)
  expect(await readFile(join(directory, release.filename), 'utf8')).toBe('existing')
  expect(desktop.shell.openPath).toHaveBeenCalledExactlyOnceWith(join(directory, release.filename.replace('.dmg', ' (1).dmg')))
  expect(desktop.app.quit).toHaveBeenCalledOnce()
  expect(install).not.toHaveBeenCalled()
})
