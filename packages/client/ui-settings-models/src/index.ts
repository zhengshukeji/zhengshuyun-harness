/** Host Loader entry declaring Models settings and onboarding options for the Client. */
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type { ModelsConfig } from './types.ts'

/** Models settings and onboarding options synced to the browser. */
export type Config = ModelsConfig

/** Schema for the volatile Models options. */
export const Config = z.object({
  credentialOnboarding: z.boolean().default(true).volatile(),
  providerCards: z.dict(z.union([z.const('hidden'), z.const('managed'), z.const('pinned')])).default({}).volatile(),
})

/**
 * Register the browser plugin without Host behavior; the Loader validates the entry's Config, and the browser face
 * receives its volatile fields.
 * @param _ctx - Host context; unused.
 * @param _config - validated Config; unused on the Host.
 */
export function apply(_ctx: Context, _config: Config): void {}
