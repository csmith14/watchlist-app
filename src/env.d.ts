interface ImportMetaEnv {
  /** Backend URL for this build, inlined by vite.config.ts `define`; empty without a backend. */
  readonly AMPLIFY_BACKEND_URL: string
  /** Publishable (anon) key for this build, inlined by vite.config.ts `define`. */
  readonly AMPLIFY_BACKEND_PUBLISHABLE_KEY: string
}
