import { createClient } from '@aws-amplifygen3/backend-client-js'

/** The Gen 3 backend client: sign-in (`.auth`) and the Data API (`.from(...)`). */
export type Backend = ReturnType<typeof createClient>

/** Thrown by `backend()` when the build has no backend URL (plain `npm run dev`). */
export class BackendNotConfigured extends Error {
  constructor() {
    super('This build has no backend: start the app with `aws amplifygen3 local run`.')
    this.name = 'BackendNotConfigured'
  }
}

export interface BackendConfig {
  url: string
  publishableKey: string
}

/** The URL and key Vite inlined at build time (vite.config.ts `define`). */
export function buildConfig(): BackendConfig {
  return {
    url: import.meta.env.AMPLIFY_BACKEND_URL ?? '',
    publishableKey: import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '',
  }
}

export function isBackendConfigured(config: BackendConfig = buildConfig()): boolean {
  return config.url !== '' && config.publishableKey !== ''
}

/** Creates a client, or throws `BackendNotConfigured` when the config is empty. */
export function createBackend(config: BackendConfig): Backend {
  if (!isBackendConfigured(config)) throw new BackendNotConfigured()
  // No authMode: cookie mode against the local stack (same host), token mode when deployed.
  return createClient(config.url, config.publishableKey)
}

let client: Backend | undefined

/** The app's one client, created on first use. */
export function backend(): Backend {
  client ??= createBackend(buildConfig())
  return client
}
