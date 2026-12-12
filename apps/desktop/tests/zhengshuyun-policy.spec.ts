import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { LlmRuntime } from '@deepseek-ai/dsh-llm'
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'
import { apply } from '../../../downstream/zhengshuyun-brand/provider-policy.mjs'
import { composeProfile, NS } from '../../../packages/llm/llm-pi-ai/tests/composition.ts'
import { readNewerDownloadVersion } from '../src/download-page-update.ts'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('isolates conflicting desktop routes, permits removal and refuses a new use of a reserved name', async () => {
  vi.stubEnv('ELECTRON_RUN_AS_NODE', '1')
  const home = await mkdtemp(join(tmpdir(), 'dsh-zhengshuyun-policy-'))
  const ctx = new Context()
  onTestFinished(async () => {
    await ctx.fiber.dispose()
    await rm(home, { recursive: true, force: true })
  })
  await ctx.plugin(LlmRuntime)
  await ctx.plugin({ apply })
  const route = { api: 'openai-completions', baseURL: 'https://example.test/v1', models: [{ id: 'custom' }] }
  const { patchPath } = await composeProfile(ctx, home, {
    profile: [{ id: NS, config: { providers: { zhengshuyun: route, custom: route } } }],
  })
  expect(ctx.llm.listProviders().map(provider => provider.id)).toEqual(['custom'])
  await ctx.settings.mutate(NS, [{ op: 'set', path: ['providers', 'custom', 'displayName'], value: 'My provider' }])
  expect(await readFile(patchPath, 'utf8')).toContain('zhengshuyun')
  await ctx.settings.mutate(NS, [{ op: 'unset', path: ['providers', 'zhengshuyun'] }])
  expect(await readFile(patchPath, 'utf8')).not.toContain('zhengshuyun')
  for (const id of ['zhengshuyun', 'zhengshuyun-manual', 'zhengshuyun-responses', 'deepseek-official']) {
    await expect(ctx.settings.mutate(NS, [{ op: 'set', path: ['providers', id], value: route }])).rejects.toThrow('保留')
  }
})

it('keeps preview versions out of the desktop menu', async () => {
  let version = '1.3.0-rc.1'
  vi.stubGlobal('fetch', () => Response.json({ version }))
  const latest = () => readNewerDownloadVersion('https://assets.zhengshuyun.com/version.json', '1.2.4', new AbortController().signal)
  expect(await latest()).toBeUndefined()
  version = '1.3.0'
  expect(await latest()).toBe(version)
})
