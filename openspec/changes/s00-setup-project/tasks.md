# Tasks

Work on branch `s00-setup-project`. Before starting, set S0's Status in `docs/planning/plan.csv` to "In progress".

## 1. Frontend (PWA)

- [ ] S0.1 Scaffold Vite's `react-ts` template at the repo root, keeping the existing dependencies. Set `"type": "module"`, a description and scripts for `dev`, `build`, `preview`, `lint`, `typecheck` (`tsc -b --noEmit` or equivalent) and `test` (Vitest). Remove the placeholder `main` and `test` fields. Verify `npm run dev` serves the template page and `npm run build` produces `dist/` (plan.csv S0 Frontend; design.md §1, §9).
- [ ] S0.2 Add `.nvmrc` with the chosen Node LTS. Verify `nvm use` picks it and `npm ci && npm run build` succeeds under it (design.md §9).
- [ ] S0.3 Add Vitest + Testing Library with the jsdom environment and a setup file. Verify a trivial sample test passes with `npm run test -- --run` (design.md §9).
- [ ] S0.4 Add React Router with a layout route (`AppLayout`: app name, primary nav with Home and About, `<Outlet/>`) and pages Home (placeholder), About (placeholder that S4 will add the TMDB credit to) and Not Found (`*`, with a link to Home). Verify with unit tests for the app-shell scenarios: shell on `/`, navigating to About keeps the layout, unknown URL shows not-found with a Home link (specs/app-shell; plan.csv S0 Frontend "routing; app shell layout"; infrastructure.mmd PWA).
- [ ] S0.5 Add a responsive base style (CSS custom properties for colors and spacing, a mobile-first layout, nav that fits a 320 px width). Verify by hand in browser devtools at 320 px, 768 px and desktop widths: no horizontal scrolling (specs/app-shell › Usable on phone and desktop screens).
- [ ] S0.6 Create the placeholder `public/icon.svg` and generate icons with `@vite-pwa/assets-generator` (`minimal-2023` preset): 64/192/512 px PNGs, 512 px maskable, 180 px Apple touch icon, `favicon.ico`. Commit the outputs, add the `<link>` tags to `index.html`, and add an npm script to regenerate them. Verify the maskable icon in maskable.app shows no clipping (specs/pwa-install › Icons; design.md §4).
- [ ] S0.7 Configure `vite-plugin-pwa` (`generateSW`, `registerType: 'autoUpdate'`, `navigateFallback: 'index.html'`). The manifest has name/short_name "Watchlist", `display: standalone`, `start_url`/`scope` `/`, theme/background colors and the icons from S0.6. Verify `npm run build && npm run preview` serves `/manifest.webmanifest` and `/sw.js`, and that Chrome DevTools › Application shows a valid manifest, an active service worker and no installability errors (specs/pwa-install; plan.csv S0 Frontend "PWA manifest and icons; service worker via vite-plugin-pwa"; design.md §3).

## 2. Backend (Amplify)

- [ ] S0.8 Add the Amplify Gen 2 backend: install `@aws-amplify/backend`, `aws-cdk-lib`, `constructs` and `aws-amplify`. Create `amplify/backend.ts` with `defineBackend({})` and `amplify/tsconfig.json`, with no sample auth/data resources. Verify `npm run typecheck` passes (plan.csv S0 Backend "Amplify Gen 2 project"; design.md §5).
- [ ] S0.9 Run `npx ampx sandbox --once` with your AWS profile and confirm it deploys and writes `amplify_outputs.json`, which `git status` shows as ignored. If an empty backend fails, apply the fallback from design.md › Risks and record what was chosen in design.md. Delete it with `npx ampx sandbox delete` (specs/deployment › Personal developer sandbox, › Secrets stay out; plan.csv S0 Backend "per-developer sandbox").
- [ ] S0.10 Call `Amplify.configure(outputs)` in `src/main.tsx` using the generated `amplify_outputs.json`. Verify `npm run dev` against a running sandbox loads the app with no console errors (design.md §5).
- [ ] S0.11 Add `amplify.yml` with the backend phase (`npm ci`, `npx ampx pipeline-deploy --branch $AWS_BRANCH --app-id $AWS_APP_ID`) and the frontend phase (`nvm use`, preBuild typecheck + lint + `test -- --run`, `npm run build`, artifacts `dist`, cache `node_modules`). Verify the same commands pass locally in sequence (specs/deployment › Production deploys from main, › Failing checks block a deploy; design.md §6).
- [ ] S0.12 Add `customHttp.yml`: `Cache-Control: no-cache` for `/index.html`, `/sw.js`, `/registerSW.js` and `/manifest.webmanifest`, and `public, max-age=31536000, immutable` for `/assets/*`. Verified in S0.17 (design.md §7).
- [ ] S0.13 In the Amplify Hosting console, add the SPA rewrite rule (the documented regex that excludes file extensions → `/index.html`, 200). Turn on auto branch detection with a change-branch pattern and auto branch deletion. Verify the settings are saved in the console (specs/deployment › Change branches get their own deploys; specs/app-shell › Deep links; plan.csv S0 Backend "branch deploys"; infrastructure.mmd Delivery; design.md §7, §8).
- [ ] S0.14 Update `README.md`:
  - Getting started: Node version, `npm ci`, `npm run dev`, tests, regenerating icons.
  - Sandbox start and delete commands.
  - How deploys work: `main` → production, change branches → preview, failing checks block a deploy.
  - Where the console-only settings from S0.13 live.

  Verify each documented command runs as written (specs/deployment).

## 3. Data (DynamoDB)

No data work in S0 (plan.csv S0 Data: "None").

## 4. Verification

- [ ] S0.15 Push `s00-setup-project`. Verify Amplify creates a branch deploy at its own URL, the build passes all phases, and the deployed preview shows the app shell. If no deploy appears, adjust the branch pattern from S0.13 (specs/deployment › Change branches get their own deploys; design.md › Risks).
- [ ] S0.16 Push a commit with a deliberately failing test to the branch. Verify the build fails and the preview keeps serving the previous version, then revert the commit (specs/deployment › Failing checks block a deploy).
- [ ] S0.17 On the branch deploy, reload `/about` and open `/does-not-exist`: verify the About page and the not-found page render (no Hosting 404). Check with `curl -I` that the S0.12 headers are set on `/sw.js` and `/assets/*` files (specs/app-shell › Deep links, › Unknown routes; design.md §7).
- [ ] S0.18 After review, merge to `main`. Verify the production build succeeds and https://watchlist-app.amplify.app/ serves the app shell instead of 404 (specs/deployment › Production deploys from main).
- [ ] S0.19 Check the "Done when" criterion on production (plan.csv S0: "A blank PWA deploys from main, opens on a phone, and can be installed to the home screen"):
  - install on Android Chrome, iOS Safari (Add to Home Screen) and desktop Chrome/Edge
  - launch from the home screen and confirm standalone mode with no browser UI
  - deploy a trivial change and confirm the installed app picks it up after a reload (specs/pwa-install).
- [ ] S0.20 Update `docs/planning/plan.csv`: set S0's Status to "Done". Record in `docs/planning/decisions.md` the decisions made in this slice: React Router, `vite-plugin-pwa` with `autoUpdate`, branch-per-change preview deploys, and the empty-backend outcome. Verify `git diff` shows only those doc changes (openspec config › archive guidance).

## Workflow follow-up

- Archive the change with `/openspec-archive-change` after S0.19 passes and the branch is merged.
