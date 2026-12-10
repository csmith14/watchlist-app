# Design

## Context

- **What S0 left behind:**
  - a Vite + React 19 + TypeScript PWA at the repo root
  - React Router's data router (`src/routes.tsx`, with an `AppLayout` layout route)
  - Vitest with Testing Library
  - `vite-plugin-pwa` (`generateSW`, `autoUpdate`, `navigateFallback: 'index.html'`)
  - `amplify.jsonc` with a `deploy` block and `spa_fallback`
- **The Gen 3 app `watchlist-app` has no backend** (`aws amplifygen3 app get` → `Backend: null`). Its environments:
  - `production` tracks `main`.
  - `preview` tracks `s0*`/`s1*` on push. Fork pull requests are off, which Gen 3 requires before it will add a backend.
- **Docker is running on the development machine**, so the local stack (`aws amplifygen3 local run`, with Mailpit for email) is available.
- **Components in `docs/infrastructure.mmd` this change builds:**
  - Backend › **Sign-in (`/auth`)**, email part only
  - Backend › **Data API (`/rest`)** with authenticated RLS-checked access
  - Postgres › **`profiles`**
  - the **PWA → Auth** and **PWA → Data API** edges.

  The diagram already shows these as planned, so it needs no change. The Google and Apple edges stay for S2 and S3.
- **Gen 3 facts that shape the design** (from the Gen 3 reference):
  - A `backend.auth` block replaces the defaults whole, so it must keep `"emailAndPassword": { "enabled": true }`.
  - With `requireEmailVerification`, sign-up returns no session and sends a verification **link**. A sign-up for a registered address gets the same response.
  - A redirect sign-in (verification link) returns to its callback origin's root with a single-use code. The client created on that page exchanges the code, then opens the page the callback named.
  - A deployed backend is on another host, so the SDK uses **token mode** and keeps the session in `localStorage`. The local stack is on `localhost`, so the SDK uses cookie mode.
  - There are no Lambda triggers, and nothing can be created in the `auth` schema (no trigger on `auth."user"`).
  - The browser gets `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` only through the bundler (Vite `define`).
  - `auth.onAuthStateChange` doesn't exist. Use `auth.getSession()`.
  - Auth email from a deployed backend goes from a shared no-reply sender, at most 100 per account per day and one per address per minute. It refuses reserved domains such as `example.com`.

## Goals / Non-Goals

**Goals:**
- Email sign-up, verification by link, sign-in, sign-out and password reset against Gen 3's built-in sign-in. Specs: `user-auth`.
- One profile row per account, created on first sign-in, readable and writable only by its owner. Specs: `user-profile`.
- A backend in every environment: local (Docker), preview (per change branch) and production. Migrations and sign-in settings deploy with the app. Specs: `deployment` › Backend deploys with the app.
- Unit tests for the auth flows and route guard that don't need a backend. RLS is checked against the local stack through the Data API.

**Non-Goals:**
- Google and Apple sign-in (S2, S3), and linking accounts across methods.
- Profile editing (S13), avatars and country (S5/S13), account deletion (S13).
- A custom SMTP sender and email templates.
- Live sync of sign-out across devices. A device notices on its next backend call or page load.

## Decisions

### 1. Verification and password reset by emailed link, not code (deviation from plan.csv)
plan.csv S1 Frontend says "verify code".
- **Chosen:** Gen 3's built-in verification (`requireEmailVerification`), which emails a link, plus the built-in reset link (`requestPasswordReset({ redirectTo })` → `/reset-password?token=…`).
- **Rejected:** codes through the `emailOtp` plugin. The first sign-in by emailed code deletes the account's password and sessions, which would break email-and-password accounts.

The sign-up page tells the user to open the link on the device they want to use. **Docs to update:** plan.csv S1 Frontend ("verify code" → "verify by emailed link"), and a row in decisions.md › Authentication (task S1.final).

### 2. One client module, created lazily
`src/backend.ts` exports `backend()`, which creates one `createClient(url, key)` on first use from `import.meta.env.AMPLIFY_BACKEND_URL` and `…_PUBLISHABLE_KEY`. Vite's `define` inlines those at build from the variables that `local run` and Amplify deployments set.
- If the URL is empty (plain `npm run dev` without the backend), `backend()` throws a typed `BackendNotConfigured` error. The auth pages show "Sign-in isn't available in this build" instead of crashing, and Home and About still work.
- Pass no `authMode`: cookie mode locally, token mode deployed.
- The root route renders inside the provider below, so a verification link's code is exchanged on any first load.
- **Rejected:** `createClientFromEnv()`. It doesn't work in the browser.

### 3. Auth state in a React context, refreshed from `getSession()`
An `AuthProvider` around the router holds:
- `status`: `'checking' | 'signedOut' | 'signedIn' | 'unavailable'`
- `user`: id, email, name
- `profile`
- the actions `signUp`, `signIn`, `signOut`, `requestPasswordReset`, `resetPassword` and `refresh`.

It calls `getSession()` on mount, after each action, and when the tab becomes visible again. The SDK has no state-change event, and that last check covers a sign-out on another device. While `checking`, protected routes and the header show a short "Checking sign-in…" placeholder, never the signed-out view.

Errors are mapped from `error.code` to plain sentences. `error.message` is only for logs.
- `INVALID_EMAIL_OR_PASSWORD` → the same "Email or password is incorrect" for both causes
- `EMAIL_NOT_VERIFIED` → "Verify your email first; we've sent a new link"
- `PASSWORD_TOO_SHORT`
- status 0 → "Can't reach the server"
- the reset token errors → "This link has expired or was already used"

### 4. Routes
| Path | Access | Page |
| --- | --- | --- |
| `/sign-in` | signed out (signed in → redirect to `next` or `/`) | email, password, links to sign up and forgot password |
| `/sign-up` | signed out | display name, email, password |
| `/check-email` | anyone | "We sent a link to <email>" with a resend button (disabled for 60 s) |
| `/forgot-password` | anyone | email → same confirmation for any address |
| `/reset-password` | anyone, needs `?token=` | new password; offers a new email on a bad token |
| `/account` | **protected** | display name, email, Sign out |

A `RequireAuth` layout route wraps the protected pages. When the user is signed out it redirects to `/sign-in?next=<path>`. `next` is used only if it starts with a single `/` (not `//`, no scheme), otherwise `/`.

Links that leave the app use the page's own origin:
- the verification `callbackURL` is `${location.origin}/sign-in?verified=1&next=/account`. **Found while applying:** the local backend verifies the address but doesn't sign the user in, and Gen 3 has no setting for that: `emailVerification` accepts only `expiresIn`, `sendOnSignIn` and `sendOnSignUp`. So the link lands on sign-in with a "Your email is verified" notice. If a deployed backend (token mode) does sign the user in, the sign-in page forwards straight to `next`. Checked on preview (2026-12-10): the deployed backend doesn't sign the user in either, so the "verified, now sign in" step is what users see everywhere.
- the reset `redirectTo` is `${location.origin}/reset-password`

The backend accepts these without `trustedOrigins` entries: deployed origins are trusted automatically, and `local run` trusts its dev server. The service worker's `navigateFallback` already serves `index.html` for these paths in the installed app.

### 5. Header account controls
`AppLayout` gets an account area beside the primary nav.
- Signed out: a "Sign in" link.
- Signed in: the display name (from the profile, else the session's name) linking to `/account`, and a "Sign out" button.
- At 320 px the name truncates with an ellipsis, so the header doesn't overflow (app-shell › Usable on phone and desktop screens).

### 6. `profiles` table and RLS
These go in the first migration (`aws amplifygen3 local migration create --description "create profiles"`).

```sql
create table public.profiles (
  id           text primary key default auth.uid() references auth."user"(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 50),
  avatar_url   text,
  country      text check (country ~ '^[A-Z]{2}$'),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy profiles_select_own on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profiles_insert_own on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
grant select on public.profiles to authenticated;
grant insert (id, display_name, avatar_url, country) on public.profiles to authenticated;
grant update (display_name, avatar_url, country, updated_at) on public.profiles to authenticated;
```

- **The id is text,** to match the auth user's id. It cascades when the user is deleted (S13).
- **No grant to `anon`,** and no `delete` grant: a profile is deleted only with its account.
- **`id` isn't updatable**, because of the column-level grant.
- **`country` is an ISO 3166-1 alpha-2 code** for S5. `updated_at` is set by the app for now. A trigger can come with S13's editing.
- **Authorization:** owner only, per decisions.md. Later slices add narrower read policies, for example a collaborator's display name in S10.

### 7. Profile creation on first sign-in, in the browser
Gen 3 has no Lambda triggers, and S1 has no Node API yet. So after any transition to `signedIn`, the `AuthProvider` runs:

```ts
backend().from('profiles').upsert(
  { id: user.id, display_name: user.name || emailLocalPart },
  { onConflict: 'id', ignoreDuplicates: true },
)
```

(insert … on conflict do nothing), then reads the row.
- It runs on every sign-in and every load. A second device or a later sign-in is a no-op, and existing values are never overwritten.
- If it fails, the user stays signed in. The Account page shows "Profile not set up yet", and the next load retries.
- **Rejected:** creating the row at sign-up. There is no session before verification, so RLS would refuse it.
- **Rejected:** a Node API endpoint. It would add the `/api` adapter a slice early, for no gain over RLS.

### 8. Adding the backend to the existing app
1. Run `aws amplifygen3 local backend add` in the repo root. It enables `"backend": {}`, scaffolds `migrations/` and `.secrets/`, and adds the client SDK packages. It rewrites `amplify.jsonc` without comments or `spa_fallback`, so **restore both** afterwards.
2. Add `backend.auth`:
   ```jsonc
   "auth": {
     "appName": "Watchlist",
     "emailAndPassword": { "enabled": true, "requireEmailVerification": true, "minPasswordLength": 8 }
   }
   ```
   `appName` is the working name: the name is still an open decision, see below. There is no `trustedOrigins`.
3. Run `aws amplifygen3 app edit --app watchlist-app --backend add`. It creates the backend without a deployment.
4. Push the branch. The preview deployment for `s01-email-auth` creates that git branch's backend branch, which waits `Queued` while its database is created (up to an hour), then applies `migrations/` and `backend.auth`.
5. Merging to `main` (with the user's go-ahead) creates production's backend branch with an empty database and no users.

### 9. Testing
- **Unit (Vitest, jsdom):** `vi.mock('./backend')` with a fake client. It covers:
  - the forms' validation and error messages
  - `RequireAuth` redirecting with `next`, and the `next` sanitizing
  - the header in each state
  - profile creation being called once per sign-in and tolerated on failure
  - the "checking" placeholder

  These run in `build:ci`, so they gate deploys.
- **RLS (local stack):** a script `scripts/check-profiles-rls.mjs` signs in as two test users with `createClientFromEnv()`. The users are created by `aws amplifygen3 local backend user create --email-verified` with a random password and deleted afterwards. It checks every `user-profile` scenario through the Data API, never as `amplify_admin`. It runs only against the local stack and isn't part of `build:ci`, which has no Docker.
- **End to end (preview, by hand):**
  - sign up with a real mailbox
  - verify from the email
  - sign in on a phone and a computer
  - check the profile with `aws amplifygen3 db query --env preview`
  - reset the password
  - sign out on one device.

### 10. Network-first pages, so every deploy reaches installed apps (added while applying)
**Found on the S1 production deploy:** the Amplify edge served the S0 `/index.html` more than two hours after the deploy, even with a query string, because the cache key ignores it. The new service worker precached that stale copy and served it for every route, so installed apps and emailed links stayed on S0 until a hard refresh. Every page URL (`/`, `/account`, `/sign-in?...`, unknown paths) is served `no-cache` and current. Only the literal `/index.html` and `sw.js` are edge-cached for a year, and the purge on deploy is best-effort. A stale `sw.js` was already seen on preview during S0.

- **Chosen:** `vite-plugin-pwa` `generateSW` with:
  - no HTML in the precache
  - the app shell precached under `/offline-shell` (a URL no link uses; Amplify serves it like any unknown path, current and `no-cache`) with a per-build revision, as the offline page
  - `navigateFallback: null`
  - a `NetworkFirst` route for navigations (4 s timeout, `precacheFallback: '/offline-shell'`)

  - **a new service worker URL every build** (`sw-<build id>.js`, registered by an inline script in the HTML, which is always fetched from the network). Preview showed the edge serving brotli clients the previous deploy's `/sw.js` for 9+ minutes across three later deploys, and a `routes` rewrite (`/app-sw` → `/sw.js`) gets the same one-year caching. A URL requested for the first time can't be stale. The usual advice against changing the worker URL assumes cache-first pages, and these pages are network-first.
  - a copy at `/sw.js` for installs from before this change. They check only `/sw.js`, so they move over only when the edge serves them a fresh copy, which may take a long time (see Risks).

  It must not precache `/` itself. Workbox's precache route answers precached URLs before any runtime route, so that would make the home page cache-first again. The first preview attempt did exactly that.

  Online, every launch and page load fetches the current page, and its hashed assets can't be stale. The service worker only decides what runs offline, so a stale `sw.js` at the edge no longer pins a release.
- **Rejected:** precaching `/` alone. It fixes the `index.html` failure, but a stale `sw.js` would still keep installed apps on the previous release.
- **Rejected:** serving `sw.js` with `no-store` from the Node adapter (the S4 plan). It needs server code for a static file, and it still leaves the precached page deciding the version.
- **Cost:** each online launch waits for one page request, then falls back to the cache after 4 s. This resolves the "Stale service worker" open decision in decisions.md (task S1.18). Modified spec: `pwa-install` › Installed app picks up new releases.

### Open decisions touched
- **App name** (decisions.md › Open decisions) shows up as `backend.auth.appName`, which appears in auth emails and sender names. The options are the working name "Watchlist" or the shortlist: Reelist, Couch Club, Co-Watch, Marquee, Cuecard, Next Up. **Chosen:** keep "Watchlist" from `src/appName.ts`, because the decision isn't made. Changing `appName` later is a one-line config change and a deploy. This doesn't resolve the open decision.

## Risks / Trade-offs

- **[Found while applying] Installs whose service worker came from S0, S1 or the first two S1.19 preview deploys can stay stuck.** Those workers serve a precached page and check only `/sw.js`, which the edge may keep stale for brotli clients for a long time. → **Mitigation:** the only such installs are the developer's own test devices (no real users yet). A hard refresh fixes a desktop browser, because the fresh page registers the per-build worker. On a phone, remove the installed app (and, on Android, clear the site's data in Chrome), then reinstall. Every deploy after S1.19 reaches installs that have the new worker on their next online launch (checked on preview: fresh install, deploy, relaunch).

- **[Found while applying] A sign-in refused as unverified sends a second verification email at once** (not skipped within 60 s, as the reference suggested). Its link has no `callbackURL` from the app and returns to the app's root page, without the "verified" notice. Either link verifies the address. → **Mitigation:** the check-email page tells the user to sign in after opening the link. Revisit if users find it confusing.
- **[Found while applying] A used or expired reset link never reaches the app.** The backend ends it on its own "Sign-in failed" page (`/auth/callback/error?error=INVALID_TOKEN`). The app's "Link expired" view covers only a link that expires while the reset page is open, and a link with no token. → Accepted: the backend page is outside the app's control. A custom page would need a backend option Gen 3 doesn't offer.

- **[Risk] The first preview deployment with a backend can sit `Queued` for up to an hour** while the branch's database is created, and fails after that. → **Mitigation:** develop against the local stack first. Push only when the local checks pass. If it fails, retry with a new push.
- **[Risk] The shared sender's limits:** 100 auth emails per account per day, one per address per minute, and no delivery to reserved domains. Testing on preview could hit them. → **Mitigation:** test flows locally with Mailpit. On preview, use one or two real addresses. A custom SMTP server is out of scope.
- **[Risk] An iOS home-screen app has its own storage, separate from Safari.** A user who verifies in Safari is signed in there, not in the installed app. → **Mitigation:** the check-email page says to sign in from the app after verifying. The device check covers both.
- **[Risk] The session is in `localStorage` in token mode**, readable by any script on the origin. → **Mitigation:** no third-party scripts and no `dangerouslySetInnerHTML`. A CSP is a later hardening item. It would need `connect-src` to include the backend origin, and Gen 3 can't set headers on static files (see S4).
- **[Risk] The verification link a refused sign-in re-sends has no `callbackURL`**, so it ends on the backend's own confirmation page. → **Mitigation:** on `EMAIL_NOT_VERIFIED` the app sends users to `/check-email`, whose resend uses `resendVerificationEmail({ callbackURL })` after the 60 s window. Either link verifies the address.
- **[Trade-off] Profile creation from the browser** depends on the app running after the first sign-in. A user who verifies and never opens the app has no profile row. → Acceptable: every later read goes through the same "ensure profile" path, and S13's account work can move it server-side if needed.
- **[Risk] The stale `sw.js` edge cache** (decisions.md › Open decisions, fix in S4) can keep an installed app on the pre-S1 build after this deploy. → **Mitigation:** device checks use the deployment's own URL or a fresh install. The fix stays in S4.

## Migration Plan

- **Additive only:** a new backend, a new table, new routes.
- **Rollback:** a web rollback restores the S0 frontend but leaves the backend and the `profiles` table in place, which is harmless with no code using them. Removing the backend (`deploy --allow-destroy`) would delete every environment's data and needs the user's go-ahead. It isn't planned.

## Open Questions

- None blocking. The S2 question about an email that already has an email-login account is noted in plan.csv S2 and stays there.
