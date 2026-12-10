# Design

## Context

See proposal.md › Why. Current state:

- **Repo:**
  - `package.json` is CommonJS with no scripts.
  - Dev dependencies are `@aws-amplify/backend-cli` and `@fission-ai/openspec`.
  - `.gitignore` already covers `amplify_outputs.json`, `.amplify/` and `dist`.
  - There is no frontend code and no `amplify/` directory.
- **AWS:** an Amplify Hosting app is connected to this GitHub repo's `main` branch, but it has had no successful build, so https://watchlist-app.amplify.app/ returns 404.
- **Local toolchain:** Node 26, npm 11.

Components this change touches in `docs/infrastructure.mmd`:
- **Clients › PWA:** "React + Vite + TypeScript, service worker, installable"
- **Delivery › Git repo → Amplify Hosting (CloudFront + S3):** branch deploys

Later slices add the Auth, API and Data subgraphs. S0 creates the Amplify Gen 2 backend they will be added to.

This design is consistent with `docs/planning/decisions.md` (PWA first; Amplify Gen 2) and `docs/infrastructure.mmd`. It touches none of the items under "Open decisions".

## Goals / Non-Goals

**Goals:**
- A repo layout that later slices only add to: `src/pages/*` and `amplify/<resource>/resource.ts`.
- A build that checks and deploys every branch with one build spec, and blocks a deploy when checks fail.
- Install works on Android, iOS and desktop.

**Non-Goals:**
- Offline reading of data and a custom install prompt (S15). S0's service worker caches only the static app shell, as a side effect of being installable.
- A UI component library or design system. Plain CSS (custom properties + CSS modules) until a slice needs more.
- End-to-end browser tests. Unit tests cover the shell, and install is checked by hand on real devices in this slice.

## Decisions

### 1. Single package at repo root: Vite + React + TypeScript, with `amplify/` alongside
This is Amplify Gen 2's standard full-stack layout: `amplify/backend.ts` sits next to the frontend, both share one `package.json`, and `amplify_outputs.json` is written to the root. The app is scaffolded from Vite's `react-ts` template. `package.json` changes to `"type": "module"`, which both Vite and the Amplify backend expect.
*Alternative:* `apps/web` + workspace. Rejected (user decision): adds monorepo build configuration with no benefit for one app.

### 2. React Router (declarative mode) for routing
Uses a `createBrowserRouter` route tree with one layout route (`AppLayout` with `<Outlet/>`) and child routes `/` (Home), `/about` (About, where S4 adds the TMDB credit) and `*` (Not Found). It is mature, small for this use, and the route-tree style handles S1's protected routes and S2/S3's OAuth callback route easily.
*Alternatives:* TanStack Router: more type safety, but the file-based setup is extra work for a handful of routes. React Router framework mode: brings in SSR/loader conventions that a static PWA doesn't need.

### 3. `vite-plugin-pwa` with `generateSW` and `registerType: 'autoUpdate'`
- Workbox precaches the built shell, and `navigateFallback: 'index.html'` makes deep links work when launched from the home screen.
- The manifest is defined in `vite.config.ts`:
  - `display: 'standalone'`, `start_url: '/'`, `scope: '/'`
  - working name "Watchlist", plus a theme and background color.
- With `autoUpdate`, a new service worker takes over on the next navigation or reload. This meets the pwa-install spec's "picks up new releases" requirement with no UI.

*Alternatives:* `registerType: 'prompt'` (an "update available" toast): useful once users have unsaved state; revisit in S15. `injectManifest`: hand-written service worker; not needed until S15's offline caching.

### 4. Icons generated from one SVG source
- `public/icon.svg` is the source, and `@vite-pwa/assets-generator` with its `minimal-2023` preset generates:
  - 64, 192 and 512 px PNGs
  - a 512 px maskable PNG
  - a 180 px Apple touch icon
  - `favicon.ico`
- Generated files are committed so the build has no image-tool step.
- The icon is a neutral placeholder: the app name is an open decision, so final brand icons replace the SVG later and the icons are regenerated.

### 5. Amplify Gen 2 backend starts with no resources
`amplify/backend.ts` is `defineBackend({})`. The scaffold's sample `auth/` and `data/` resources are deleted: S1 adds auth with the profile trigger, and S6 adds data, so nothing deploys before its slice. The frontend calls `Amplify.configure(outputs)` in `main.tsx` now, so S1 only adds resources.
*Risk:* an empty backend is unusual; see Risks.

### 6. One `amplify.yml` for every branch
- **backend:** `npm ci`, then `npx ampx pipeline-deploy --branch $AWS_BRANCH --app-id $AWS_APP_ID`. This deploys that branch's stack and writes `amplify_outputs.json`.
- **frontend:**
  - preBuild: `npm run typecheck && npm run lint && npm run test -- --run`
  - build: `npm run build`
  - artifacts: `dist/**/*`
  - cache: `node_modules/**/*`

The preBuild step runs after the backend phase, so typecheck sees `amplify_outputs.json`. If any step fails, the build fails and Amplify keeps serving the previous deploy (deployment spec › Failing checks block a deploy).

### 7. Hosting rules: SPA rewrite in the app settings, cache headers in `customHttp.yml`
- **SPA rewrite:** Amplify Hosting needs a 200 rewrite to `/index.html` for client-side routes. It is set once in the Hosting app's *Rewrites and redirects*, using the documented SPA regex rule that excludes file extensions. It applies to all branches.
- **Cache headers:** `customHttp.yml` at the repo root (read by Amplify Hosting) sets:
  - `Cache-Control: no-cache` for `/sw.js`, `/registerSW.js`, `/index.html` and `/manifest.webmanifest`, so installed apps find updates promptly
  - long-lived immutable caching for hashed files under `/assets/*`.

*Alternative:* add the rewrite through the AWS CLI `update-app --custom-rules`: same result, but harder to see; the console is fine for one rule. Recorded in the README.

### 8. Branch deploys via Amplify auto branch detection
- `main` is the production branch (custom domain watchlist-app.amplify.app).
- Turn on auto branch creation with a pattern matching change branches (e.g. `s*-*`), and turn on auto branch deletion.
- Each branch gets its own backend stack via `pipeline-deploy`, matching the deployment spec. Branches such as `chore/*` don't match the pattern, so they don't deploy.

*Alternative:* pull request previews: Gen 2 PR previews share a backend unless configured otherwise. Branch-per-change matches the project's branch-per-change rule more simply.

### 9. Tooling: Vitest + Testing Library, ESLint from the Vite template, Node LTS pinned
- Tests run under jsdom (Vitest + Testing Library) and render the router in memory to cover the app-shell scenarios.
- `.nvmrc` pins the newest Node LTS that the Amplify build image supports (24, else 22). `amplify.yml` runs `nvm use` so local and CI builds match on major features. Local Node 26 is newer but compatible.

## Risks / Trade-offs

- **[Risk]** `defineBackend({})` with no resources may fail to synthesize or deploy. → **Mitigation:** check it in the sandbox first (tasks › Backend). If it fails, keep a minimal harmless resource, or skip the backend phase in `amplify.yml` until S1 and note that in the README.
- **[Risk]** The auto branch detection pattern syntax may not match `s*-*` as intended (Amplify uses glob patterns). → **Mitigation:** check by pushing this change's own branch `s00-setup-project` and seeing whether a branch deploy appears; adjust the pattern if needed.
- **[Risk]** Preview stacks for every change branch cost money and leave stacks behind if auto-deletion fails. → **Mitigation:** auto branch deletion is on. S14 adds a budget alert; until then, check the console when branches are deleted.
- **[Risk]** iOS doesn't show an install prompt, and it caches PWAs aggressively. → **Mitigation:** test Add to Home Screen by hand on a real iPhone; the `no-cache` headers on `index.html` and `sw.js` help with updates.
- **[Trade-off]** `autoUpdate` can switch versions under a user mid-session on reload. That's fine while the app has no user data; revisit with a prompt in S15.
- **[Trade-off]** The placeholder name and icons ship to production. That's acceptable for a proof of concept; the open decision on the name will replace them.

## Migration Plan

1. Build and test locally and in a personal sandbox. Push the `s00-setup-project` branch and confirm a branch deploy appears.
2. Merge to `main`. Hosting builds and https://watchlist-app.amplify.app/ starts serving the app (it currently serves 404, so there's nothing to break).
3. **Rollback:** redeploy the previous successful build from the Amplify console, or revert the merge commit on `main`.

## Open Questions

- Final app name, colors and icons: an open decision in `decisions.md`. Swapping them later only means changing the manifest fields and regenerating the icons; specs and tasks stay the same.
