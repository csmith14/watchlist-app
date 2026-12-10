# Tasks

Work on branch `s01-email-auth`. Before starting, set S1's Status in `docs/planning/plan.csv` to "In progress". The groups run Backend → Data → Frontend because each one builds on the one before it.

## 1. Backend (Amplify)

- [x] S1.1 Run `aws amplifygen3 local backend add` at the repo root, then restore what it drops from `amplify.jsonc`: `spa_fallback` and the comments. Verify:
  - `amplify.jsonc` has `name`, `deploy`, `spa_fallback` and `"backend": {}`
  - `migrations/` exists
  - `.secrets/` and `amplify.local.json` are ignored (`git check-ignore`)
  - `package.json` gained `@aws-amplifygen3/backend-client-js` (and its siblings), with versions resolved by npm
  - `npm run build:ci` still passes

  (plan.csv S1 Backend "Gen 3 backend added"; design.md §8.1)
- [x] S1.2 Add `backend.auth` to `amplify.jsonc`: `appName: "Watchlist"`, and `emailAndPassword` with `enabled`, `requireEmailVerification` and `minPasswordLength: 8`. Verify:
  - `aws amplifygen3 local run` starts the stack without `invalid_auth_config` or an `appName` warning
  - `local status` reports Mailpit running

  (plan.csv S1 Backend; decisions.md Authentication "requireEmailVerification"; design.md §8.2, Open decisions touched › App name)
- [x] S1.3 Expose the backend to the browser: add Vite `define` for `import.meta.env.AMPLIFY_BACKEND_URL` and `…_PUBLISHABLE_KEY` (empty string when unset), with a type declaration. Add `src/backend.ts` with a lazy `backend()` that throws `BackendNotConfigured` when the URL is empty. Verify:
  - a unit test covers both the configured and the unconfigured case
  - under `local run`, the dev server's preflight `curl -si -X OPTIONS -H 'Origin: <dev origin>' -H 'Access-Control-Request-Method: GET' <endpoint>/auth/get-session` returns `access-control-allow-origin: <dev origin>`

  (infrastructure.mmd PWA → Auth; design.md §2)
- [x] S1.4 Create the cloud backend with `aws amplifygen3 app edit --app watchlist-app --backend add`. Verify `aws amplifygen3 app get --app watchlist-app --output json` shows `Backend.Status` `READY` (it may read `CREATING` first). (plan.csv S1 Backend; design.md §8.3)
- [x] S1.5 Update `README.md`:
  - the local stack (Docker required; `aws amplifygen3 local run` starts the backend, Mailpit and the dev server; `local stop`)
  - where auth email goes locally (the Mailpit URL from `local status`)
  - each environment has its own database and users
  - plain `npm run dev` runs without sign-in

  Verify each documented command runs as written. (specs/deployment › Backend deploys with the app; design.md §2)

## 2. Data (Postgres)

- [x] S1.6 Create the `profiles` migration with `aws amplifygen3 local migration create --description "create profiles"`. It includes:
  - the table, with `id text` defaulting to `auth.uid()` and referencing `auth."user"` on delete cascade
  - checks on `display_name` and `country`
  - RLS enabled
  - select, insert and update policies for the owner only
  - a select grant, and column-level insert and update grants to `authenticated` (no `anon`, no delete)

  Verify `aws amplifygen3 local migration apply` applies it and `aws amplifygen3 local db lint --level error` reports nothing. (plan.csv S1 Data; decisions.md Platform and architecture "RLS"; infrastructure.mmd Profiles; design.md §6)
- [x] S1.7 Add `scripts/check-profiles-rls.mjs`, which runs against the local stack only. It creates two verified test users with `aws amplifygen3 local backend user create --email-verified`, using a random password that is never committed. It signs in as each through `createClientFromEnv()` and checks every `user-profile` scenario through the Data API:
  - the owner inserts and reads their own row
  - a second insert for the same id doesn't duplicate it
  - A can't read B's row, insert a row with B's id, update B's row, or change their own id
  - `anon` gets nothing back

  It then deletes the test users. Verify the script passes and `local backend user list` shows no leftover test users. (specs/user-profile; design.md §6, §9)

## 3. Frontend (PWA)

- [x] S1.8 Add the `AuthProvider` context and a `useAuth` hook:
  - states `checking`, `signedOut`, `signedIn` and `unavailable`
  - `getSession()` on mount, after each action, and on `visibilitychange`
  - the actions `signUp` (with `callbackURL` `${origin}/account`), `signIn`, `signOut`, `requestPasswordReset` (`redirectTo` `${origin}/reset-password`), `resetPassword`, `resendVerification` and `refresh`
  - error codes mapped to plain messages

  Wrap the router in it. Verify with unit tests against a mocked `backend()`: each state transition, each error mapping, and the `checking` placeholder. (specs/user-auth › Session restore, › Sign in, › Sign out; design.md §3)
- [x] S1.9 Add profile creation: on each transition to `signedIn`, run the upsert with `ignoreDuplicates` (display name from the session's name, else the email's local part), then read the profile into context. A failure is tolerated, and the next load retries. Verify with unit tests: it is called once per sign-in, existing values aren't overwritten, and a failure leaves the user signed in. (specs/user-profile › Profile created on first sign-in; plan.csv S1 Backend "profile row created on first sign-in"; design.md §7)
- [x] S1.10 Add the sign-up, check-email (with a resend button disabled for 60 s), sign-in, forgot-password and reset-password pages, with the routes from design.md §4. Verify with unit tests:
  - client-side validation (an 8-character minimum)
  - the same "check your email" result for a new and an already-registered address
  - the same sign-in error for a wrong password and an unknown email
  - `EMAIL_NOT_VERIFIED` leads to check-email
  - the "can't reach the server" message keeps typed values but clears the password
  - the reset page handles a missing or bad token

  (specs/user-auth › Sign up, › Verify, › Sign in, › Reset a forgotten password; design.md §1, §4)
- [x] S1.11 Add the `RequireAuth` layout route and the `/account` page (display name, email, Sign out, and "Profile not set up yet" if the profile is missing). Verify with unit tests:
  - signed out, `/account` → `/sign-in?next=%2Faccount`, then back to `/account` after signing in
  - signed in, the page renders
  - `next` values `//evil.example`, `https://evil.example` and `javascript:` fall back to `/`

  (specs/user-auth › Protected routes need a signed-in user; specs/user-profile › Owner reads their profile; design.md §4)
- [x] S1.12 Add the header account controls to `AppLayout`: Sign in when signed out; when signed in, the display name linking to Account, and Sign out. Verify:
  - unit tests cover the header in each state
  - the existing app-shell tests still pass
  - at 320 px with a 50-character display name there is no horizontal scroll (Playwright on the dev server)

  (specs/user-auth › Account state in the app header; openspec/specs/app-shell › Usable on phone and desktop screens; design.md §5)
- [x] S1.13 Walk through the flows locally under `aws amplifygen3 local run`:
  - sign up
  - verify from the Mailpit email, which lands on `/account` signed in with a profile row
  - reload and stay signed in
  - sign out
  - sign in on a second browser profile while the first stays signed in, then sign out on one and the other stays signed in
  - forgot password, reset from the Mailpit link, and the old password fails

  Verify the profile row with `aws amplifygen3 local db query "select id, display_name from public.profiles"`. (specs/user-auth; specs/user-profile; design.md §9)

## 4. Verification

- [x] S1.14 Push `s01-email-auth`. Verify:
  - the preview deployment leaves `Queued`, applies the migration and succeeds (`aws amplifygen3 deployment list --env preview`, `aws amplifygen3 migration list --env preview`)
  - `GET <AMPLIFY_BACKEND_URL>/health` returns 200
  - `aws amplifygen3 db lint --env preview` reports nothing
  - production is unchanged

  (specs/deployment › Backend deploys with the app, › Change branches deploy to preview)
- [x] S1.15 On the preview deployment's own URL, with a real mailbox (the user's, with their go-ahead):
  - sign up
  - verify from the email
  - sign in on a phone and a computer
  - check the profile with `aws amplifygen3 db query --env preview "select id, display_name from public.profiles"`
  - reset the password
  - sign out on one device while the other stays signed in
  - relaunch the installed PWA and stay signed in
  - an account created on preview can't sign in on production

  (plan.csv S1 "Done when"; specs/user-auth › Signed in on several devices, › Session restore; specs/deployment › Accounts don't cross environments)

  Result (user, 2026-12-10, deployment h9iclpzeux): the verification link opens sign-in with "Your email is verified"; sign-in state is correct across two devices; password reset works; the installed PWA stays signed in after closing. The preview database has 1 verified user with 1 profile. After S1.16, the user confirmed the preview account doesn't sign in on production. Note: the first visit to production after the deploy kept the S0 build until a second reload (service worker update; see S4).
- [x] S1.16 With the user's go-ahead, merge to `main`. Verify:
  - the production deployment succeeds and creates production's backend branch (`aws amplifygen3 branch list --env production`)
  - `aws amplifygen3 migration list --env production` shows the migration applied
  - https://watchlist-app.amplify.app/ shows Sign in in the header

  (specs/deployment › Production deploys from main, › Backend deploys with the app)
- [x] S1.19 Make page loads network-first in the service worker (design.md §10). Verify:
  - the build emits `sw-<build id>.js` (and an identical legacy `sw.js`), registered inline in `index.html`, and precaches only `/offline-shell` as HTML (not `/` or `index.html`)
  - with the local production build, offline `/`, `/about` and `/account` render from the cached shell
  - on preview, two deploys in a row: install the app from the first, deploy a visible change, and confirm the installed app and a fresh tab both show the change on the next launch, with no hard refresh
  - `/`, deep links and `/sign-in?...` are still served `no-cache`

  (specs/pwa-install › Installed app picks up new releases; decisions.md Open decisions "Stale service worker")

  Result (preview, 2026-12-10, deployments a1krcd796j → 809909qwmn): a fresh install showed deploy B's build on its first launch after B, and so did a new tab at the emailed-link URL. Its worker moved to B's `sw-<id>.js`. Offline `/`, `/about` and `/account` render from `/offline-shell`. A profile stuck on an earlier faulty worker stayed stuck, because the edge kept the old `/sw.js` for brotli clients (design.md Risks).
- [x] S1.20 With the user's go-ahead, merge S1.19 to `main`. Verify the production deploy succeeds, `https://watchlist-app.amplify.app/sw.js` has no HTML precache entry, and the user's installed app shows the S1 header after relaunching (reinstalling only if its old service worker never fetches the new `sw.js`). (specs/pwa-install; specs/deployment › Production deploys from main)
- [x] S1.17 Check the "Done when" criterion on production (plan.csv S1: "A new user can register by email, sign in on two devices, and gets a profile record"). The user registers with their own email, signs in on two devices, and the profile row is confirmed with `aws amplifygen3 db query --env production "select id, display_name from public.profiles"` (with the user's go-ahead for the production query). (plan.csv S1 "Done when"; specs/user-auth › Two devices)
- [x] S1.18 Update the docs:
  - `docs/planning/plan.csv`: set S1's Status to "Done", and change S1 Frontend's "verify code" to "verify by emailed link"
  - `docs/planning/decisions.md`: add Authentication rows for verification and reset by emailed link (not code), and for profile creation in the browser on first sign-in
  - add the preview tracking pattern `s2*` with `aws amplifygen3 env edit --env preview` when S2 starts (noted in decisions.md)

  Verify `git diff` shows only those doc changes. (design.md §1, §7; openspec config › archive guidance)

## Workflow follow-up

- Archive the change after S1.17 passes and the branch is merged.
- Before archiving, consider deleting the `s01-email-auth` preview backend branch (`aws amplifygen3 branch delete --name s01-email-auth --env preview`, with the user's go-ahead). It keeps running and counts against the branch limit. The S0 design noted this step for S1.
