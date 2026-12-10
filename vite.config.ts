/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const THEME_COLOR = '#101418'
// Changes every build, so the precached offline page (`/`) is refreshed on each deploy.
const BUILD_ID = process.env.AWS_COMMIT_ID ?? String(Date.now())
const OFFLINE_SHELL = '/offline-shell'

// https://vite.dev/config/
export default defineConfig({
  // `aws amplifygen3 local run` and every Amplify deployment set these for the dev server and the
  // build. Both are safe in the browser: the publishable key only grants `anon`, and RLS decides
  // what each user reaches. Empty when unset (plain `npm run dev`): sign-in is then unavailable.
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(
      process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '',
    ),
  },
  plugins: [
    react(),
    VitePWA({
      // A new service worker takes over on the next load; no "update available" UI until S15.
      // Which app version runs is decided by the network-first page fetch below, not by this.
      registerType: 'autoUpdate',
      strategies: 'generateSW',
      includeAssets: ['favicon.ico', 'icon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        // Working name until the open "App name" decision is settled (src/appName.ts).
        name: 'Watchlist',
        short_name: 'Watchlist',
        description: 'Shared movie and TV watch lists',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: THEME_COLOR,
        background_color: THEME_COLOR,
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Pages are network-first, so an online launch always runs the current deploy. Amplify
        // serves every page URL with `no-cache`, but caches `/index.html` and `sw.js` at the edge
        // for up to a year (its purge on deploy is best-effort), so neither may decide which
        // version runs. The service worker only supplies the offline fallback.
        navigateFallback: null,
        // No HTML in the precache: a stale `/index.html` from the edge would pin the old app.
        globPatterns: ['**/*.{js,css,ico,png,svg,webmanifest}'],
        // The offline page for any route: the app shell under a URL no link uses. Amplify serves
        // it like any unknown path (current index.html, `no-cache`). It must not be `/`: the
        // precache answers its own URLs first, so precaching `/` would pin the home page.
        additionalManifestEntries: [{ url: OFFLINE_SHELL, revision: BUILD_ID }],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.mode === 'navigate',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'pages',
              networkTimeoutSeconds: 4,
              precacheFallback: { fallbackURL: OFFLINE_SHELL },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
