/** Models settings plugin configuration shared by the Host and Client faces; types only. */
import type { Volatile } from '@deepseek-ai/cordis'

/** Presentation overrides keyed by model provider ID. */
export type ProviderCards = Readonly<Record<string, 'hidden' | 'managed' | 'pinned'>>

/** Models settings and onboarding options synced to the browser. */
export interface ModelsConfig {
  /** Offer the browser API-key step automatically when no native shell owns credential onboarding. */
  credentialOnboarding: Volatile<boolean>
  /** Hide a provider, show its live registration as a read-only card, or move it to the top of the add list. */
  providerCards: Volatile<ProviderCards>
}
