# Tasks

Work on branch `s00-setup-project`. Before starting, set S0's Status in `docs/planning/plan.csv` to "In progress".

## 1. Frontend (PWA)

- [x] S0.1 Scaffold Vite's `react-ts` template at the repo root, keeping the existing dependencies. Set `"type": "module"`, a description and scripts for `dev`, `build`, `preview`, `lint`, `typecheck` (`tsc -b --noEmit` or equivalent) and `test` (Vitest). Remove the placeholder `main` and `test` fields. Verify `npm run dev` serves the template page and `npm run build` produces `dist/` (plan.csv S0 Frontend; design.md §1, §9).
- [x] S0.2 Add `.nvmrc` with the chosen Node LTS. Verify `nvm use` picks it and `npm ci && npm run build` succeeds under it (design.md §9).
- [x] S0.3 Add Vitest + Testing Library with the jsdom environment and a setup file. Verify a trivial sample test passes with `npm run test -- --run` (design.md §9).
- [x] S0.4 Add React Router with a layout route (`AppLayout`: app name, primary nav with Home and About, `<Outlet/>`) and pages Home (placeholder), About (placeholder that S4 will add the TMDB credit to) and Not Found (`*`, with a link to Home). Verify with unit tests for the app-shell scenarios: shell on `/`, navigating to About keeps the layout, unknown URL shows not-found with a Home link (specs/app-shell; plan.csv S0 Frontend "routing; app shell layout"; infrastructure.mmd PWA).
- [x] S0.5 Add a responsive base style (CSS custom properties for colors and spacing, a mobile-first layout, nav that fits a 320 px width). Verify by hand in browser devtools at 320 px, 768 px and desktop widths: no horizontal scrolling (specs/app-shell › Usable on phone and desktop screens).
- [x] S0.6 Create the placeholder `public/icon.svg` and generate icons with `@vite-pwa/assets-generator` (`minimal-2023` preset): 64/192/512 px PNGs, 512 px maskable, 180 px Apple touch icon, `favicon.ico`. Commit the outputs, add the `<link>` tags to `index.html`, and add an npm script to regenerate them. Verify the maskable icon in maskable.app shows no clipping (specs/pwa-install › Icons; design.md §4).
- [x] S0.7 Configure `vite-plugin-pwa` (`generateSW`, `registerType: 'autoUpdate'`, `navigateFallback: 'index.html'`). The manifest has name/short_name "Watchlist", `display: standalone`, `start_url`/`scope` `/`, theme/background colors and the icons from S0.6. Verify `npm run build && npm run preview` serves `/manifest.webmanifest` and `/sw.js`, and that Chrome DevTools › Application shows a valid manifest, an active service worker and no installability errors (specs/pwa-install; plan.csv S0 Frontend "PWA manifest and icons; service worker via vite-plugin-pwa"; design.md §3).

## 2. Backend (Amplify)

- [x] S0.8 Remove the Gen 2 pieces added in the first S0.8 (`amplify/`, `@aws-amplify/backend*`, `aws-cdk-lib`, `constructs`, `tsx`, `aws-amplify`, the tsconfig reference). Add `amplify.jsonc` (name `watchlist-app`; install `npm ci`; build `npm run build:ci`; output `dist`; `spa_fallback: "/index.html"`) and the `build:ci` script. Ignore `.secrets/`, `amplify.local.json` and `/.amplify/` in `.gitignore`. Verify `npm ci && npm run build:ci` passes, `git check-ignore .secrets/x amplify.local.json .amplify/x` lists all three, and `aws amplifygen3 app get` run from the repo root resolves to the `watchlist-app` app (specs/deployment › Same checks run locally, › Secrets and local state stay out; plan.csv S0 Backend; design.md §5, §6, §7).
- [x] S0.9 Configure environment branch tracking: `production` tracks `main` with deploy-on-push; `preview` tracks `s0*` and `s1*` with deploy-on-push. Verify with `aws amplifygen3 env get --env production` and `--env preview` (Git branches and Deploy on push) (specs/deployment › Production deploys from main, › Change branches deploy to preview; plan.csv S0 Backend; infrastructure.mmd Delivery; design.md §8).
- [x] S0.10 Update `README.md`: Gen 3 platform, the environments table, how deploys work (`main` → production, change branches → preview, failing checks block a deploy), and the local commands. Verify each documented command runs as written (specs/deployment).

## 3. Data (Postgres)

No data work in S0 (plan.csv S0 Data: "None").

## 4. Verification

- [x] S0.11 Push `s00-setup-project`. Verify a preview deployment builds (`aws amplifygen3 deployment list`), its URL shows the app shell, and production is unchanged (specs/deployment › Change branches deploy to preview).
- [x] S0.12 Push a commit with a deliberately failing test to the branch. Verify the deployment fails and the preview keeps serving the previous version, then revert the commit and confirm the next deployment succeeds (specs/deployment › Failing checks block a deploy).
- [x] S0.13 On the preview deployment URL:
  - reload `/about` and open `/does-not-exist`, and check both render inside the app layout (no plain-text Not Found)
  - check with headless Chrome that the manifest is valid, the service worker activates and there are no installability errors
  - deploy a trivial change and confirm a page that was already open picks it up after a reload.

  (specs/app-shell › Deep links, › Unknown routes; specs/pwa-install; design.md §7, Risks.)

  Result: deep links, not-found and installability pass. The update check passes on the deployment's own URL but not on the shared preview URL, where an edge kept the old `sw.js` for over 10 hours. Accepted as a known risk and moved to S4 (design.md Risks; decisions.md Open decisions).
- [x] S0.14 With the user's go-ahead, merge to `main`. Verify the production deployment succeeds and https://watchlist-app.amplify.app/ serves the app shell instead of 404 (specs/deployment › Production deploys from main).
- [x] S0.15 Check the "Done when" criterion on production (plan.csv S0: "A blank PWA deploys from main, opens on a phone, and can be installed to the home screen"). This needs real devices, so the user does it:
  - install on Android Chrome, iOS Safari (Add to Home Screen) and desktop Chrome/Edge
  - launch from the home screen and confirm standalone mode
  - confirm a later deploy reaches the installed app after a reload (specs/pwa-install).

  Result (user, 2026-12-10): the site is live and the PWA works on mobile. The update check is tracked with the stale `sw.js` risk in S4.
- [x] S0.16 Update `docs/planning/plan.csv`: set S0's Status to "Done". Record in `docs/planning/decisions.md` this slice's decisions: React Router, `vite-plugin-pwa` with `autoUpdate`, `build:ci` as the Gen 3 build, and preview tracking `s0*`/`s1*`. Verify `git diff` shows only those doc changes (openspec config › archive guidance).

## Workflow follow-up

- Archive the change with `/openspec-archive-change` after S0.15 passes and the branch is merged.
