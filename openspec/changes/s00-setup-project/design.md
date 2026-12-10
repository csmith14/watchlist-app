# Design

## Context

See proposal.md › Why. Current state:

- **Platform:** the app is an **Amplify Gen 3** app (`aws amplifygen3`), not Gen 2. The first version of this design assumed Gen 2. Work stopped after S0.8 when `aws amplify list-apps` found nothing and `aws amplifygen3 app get --app watchlist-app` found the app. The project then chose Gen 3 (decisions.md › Platform and architecture, 2026-12-09), and this design was rewritten. The Gen 2 backend folder and packages added in the first S0.8 were removed.
- **The Gen 3 app `watchlist-app`** (us-east-1):
  - connected to `github.com/csmith14/watchlist-app`, production branch `main`
  - stored build settings: `npm ci`, `npm run build`, output `dist`
  - no backend
  - `preview` and `production` environments; production is https://watchlist-app.amplify.app (404 until the first build).
- **Already built (S0.1–S0.7):** the Vite + React + TypeScript PWA at the repo root, with routing, shell, tests, icons and service worker.

Components this change touches in `docs/infrastructure.mmd`:
- **Clients › PWA:** "React + Vite + TypeScript, service worker, installable"
- **Delivery › GitHub repo → Amplify Gen 3 hosting:** main → production, change branches → preview

The Server (`/api`) and Backend subgraphs arrive in S4 and S1.

## Goals / Non-Goals

**Goals:**
- A repo layout that later slices only add to: `src/pages/*` and, from S1, `migrations/` plus `backend` in `amplify.jsonc`.
- One build command that checks and builds every deploy, and blocks a deploy when a check fails.
- Install works on Android, iOS and desktop.

**Non-Goals:**
- Offline reading of data and a custom install prompt (S15). S0's service worker caches only the static app shell, as a side effect of being installable.
- A UI component library or design system. Plain CSS (custom properties + CSS modules) until a slice needs more.
- End-to-end browser tests in CI. Unit tests cover the shell, and install is checked on real devices in this slice.
- A Gen 3 backend. S1 adds it with `aws amplifygen3 local backend add`.

## Decisions

### 1. Single package at repo root: Vite + React + TypeScript
`aws amplifygen3 create` detects a Vite app at the root and expects a `dist` output, which is how the app is already configured. The app was scaffolded from Vite's `react-ts` template, and `package.json` is `"type": "module"`. The current template uses **oxlint** (not ESLint) and **TypeScript 7**; both are kept as the template ships them.
*Alternative:* `apps/web` + workspace. Rejected (user decision): monorepo settings with no benefit for one app.

### 2. React Router (declarative mode) for routing
Uses a `createBrowserRouter` route tree with one layout route (`AppLayout` with `<Outlet/>`) and child routes `/` (Home), `/about` (About, where S4 adds the TMDB credit) and `*` (Not Found). It handles S1's protected routes and S2/S3's OAuth return route easily.
*Alternatives:* TanStack Router: more type safety, but extra setup for a handful of routes. React Router framework mode: brings in server-rendering conventions that a static PWA doesn't need.

### 3. `vite-plugin-pwa` with `generateSW` and `registerType: 'autoUpdate'`
- Workbox precaches the built shell, and `navigateFallback: 'index.html'` serves client routes from the service worker once it's installed.
- The manifest has `display: 'standalone'`, `start_url`/`scope` `/`, and the working name "Watchlist".
- With `autoUpdate`, a new service worker takes over on the next navigation or reload.

*Alternatives:* `registerType: 'prompt'` (an "update available" toast): revisit in S15, when users have state to lose. `injectManifest`: not needed until S15's offline caching.

### 4. Icons generated from one SVG source
`public/icon.svg` is the source. `@vite-pwa/assets-generator` (`minimal-2023` preset, dark background for the maskable and Apple icons) generates the PNGs and `favicon.ico`, and they're committed. The icon is a placeholder until the app name is decided.

### 5. `amplify.jsonc` at the repo root, with no backend yet
```jsonc
{ "name": "watchlist-app",
  "deploy": { "install": "npm ci", "build": "npm run build:ci", "output_directory": "dist" },
  "spa_fallback": "/index.html" }
```
- At deploy time, non-empty `amplify.jsonc` values override the build settings stored on the app, so the file is the one source of truth.
- `name` matches the existing app, so `aws amplifygen3` commands run from the repo root find it without `--app`.
- No `backend` block: S1 adds it.

*Alternative:* leave the stored app settings (`npm run build`) and no `amplify.jsonc`. Rejected: the settings wouldn't be version-controlled, checks wouldn't run in the build, and S1 needs the file anyway.

### 6. `build:ci` runs the checks, then the build
`build:ci` = `typecheck && lint && test --run && build`. Gen 3 runs `deploy.build` on its build service, so a failing step fails the deployment, and the environment keeps serving its current leader. Developers run the same script locally (deployment spec › Same checks run locally). Gen 3 always builds on Node.js 24 whatever `.nvmrc` says, so `.nvmrc` pins 24 to match.

### 7. Client routes via `spa_fallback`, not a `/*` route
`spa_fallback: "/index.html"` serves the app for paths that aren't built files, and keeps real 404s for missing assets. A `"/*"` rewrite would also answer requests for scripts and styles with HTML, so the app would load blank.

### 8. Environments: production tracks `main`, preview tracks change branches
- `production` tracks `main` with push deploys. It was connected that way when the app was created; this change confirms it.
- `preview` tracks `s0*` and `s1*` (Gen 3 patterns allow only a trailing `*`, so these cover the change names `s00-…` to `s19-…`) with push deploys on.
- Every deployment gets its own URL. With auto-promote on, the preview environment's main URL serves whichever change branch deployed last, so share the deployment URL for a specific branch.
- From S1, each git branch in preview gets its own empty backend branch (database) with migrations applied.

*Alternatives:* PR-triggered previews: equivalent, but they need a PR open before the first preview. A custom environment per change: isolated URLs, but each change needs setup and an environment role. Can revisit if previews collide.

### 9. Tooling: Vitest + Testing Library, oxlint, TypeScript project references
Vitest runs under jsdom and renders the route tree in a memory router for the app-shell scenarios. `tsc -b` type-checks app and config sources.

## Risks / Trade-offs

- **[Risk, seen in S0.13]** Gen 3 can't set response headers for static files, and the edge caches them with `s-maxage=31536000`; the purge after each deploy is best-effort. On the preview environment's shared URL, one edge kept serving the old `sw.js` (for Chrome's `Accept-Encoding: gzip, deflate, br, zstd` only) more than 10 hours after the next deploy, while the new `index.html` and the deployment's own URL served the new release. A browser that gets the old `sw.js` never sees an update, so an installed app can stay on an old release until that edge's copy expires or is purged. → **Mitigation:** accepted for S0, since there is no user data yet. S4, which adds the Node adapter for `/api`, serves `/sw.js` from it with `Cache-Control: no-store` (and checks `index.html` the same way). Until then, a stale edge is worked around by redeploying, and updates are checked on the deployment's own URL.
- **[Risk]** On the preview environment's main URL, concurrent change branches overwrite each other. → **Mitigation:** use per-deployment URLs from `aws amplifygen3 deployment list`. Revisit with per-change environments if that's painful.
- **[Risk]** Preview backends (from S1) keep running and count against the branch limit until deleted. Deleting a git branch doesn't remove them. → **Mitigation:** archiving a change includes `aws amplifygen3 branch delete` for its preview backend branch once the backend exists. S1 adds that step to the workflow.
- **[Risk]** iOS doesn't show an install prompt and caches PWAs aggressively. → **Mitigation:** test Add to Home Screen by hand on a real iPhone (S0.15).
- **[Trade-off]** `autoUpdate` can switch versions on reload. That's fine while the app has no user data.
- **[Trade-off]** The placeholder name and icons ship to production until the app name is decided.

## Migration Plan

1. Push `s00-setup-project` and confirm a preview deployment builds and serves the shell.
2. Merge to `main` (the user's go-ahead releases to production). Production builds, and https://watchlist-app.amplify.app/ serves the app instead of 404.
3. **Rollback:** `aws amplifygen3 rollback -e production` to the previous deployment (with the user's go-ahead), or revert the merge commit on `main`.

## Open Questions

- Final app name, colors and icons: an open decision in `decisions.md`. Swapping them later only means changing the manifest fields and regenerating the icons.
