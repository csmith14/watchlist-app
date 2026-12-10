# Proposal

## Why

Slice **S1, Email sign-up and sign-in** (`docs/planning/plan.csv`, phase MVP) gives the app its first users. Every slice that stores user data needs a signed-in user and a profile row first: lists (S6), items (S7), invites (S9) and collaborator editing (S10). So do the other sign-in methods, Google (S2) and Apple (S3). The Amplify Gen 3 app `watchlist-app` has no backend yet (`app get` shows `Backend: null`), so this slice also adds the Gen 3 backend (sign-in and Postgres) that later slices build on.

**Depends on:** S0, Project skeleton and deploy pipeline, which is **Done** (archived 2026-12-10 as `2026-12-10-s00-setup-project`).

**Success criterion** (plan.csv S1 "Done when"): *A new user can register by email, sign in on two devices, and gets a profile record.*

Relevant decisions (`docs/planning/decisions.md`):
- Platform and architecture: AWS Amplify **Gen 3**, with built-in sign-in, a managed Postgres backend with row level security (RLS), and a Node API.
- Platform and architecture, "Accept Gen 3's limits": there are no Lambda triggers, so the app creates the profile row on first sign-in.
- Platform and architecture: production tracks `main`, and each change branch deploys to `preview` with a backend branch (database and users) of its own.
- Authentication: use Gen 3's built-in sign-in (`backend.auth`), not a hand-rolled one, with `requireEmailVerification` turned on.
- Authentication: the sign-in methods are email, Google and Apple. This slice delivers email; S2 and S3 add the other two.

## What Changes

- **Frontend (PWA):**
  - Pages to sign up, sign in, ask for a password reset and set a new password, plus a page that tells a new user to check their email for the verification link.
  - Sign out from the app header, which also shows who is signed in.
  - Protected routes: a signed-out visitor who opens one is sent to sign in and comes back after signing in. A new **Account** page shows the profile and is the first protected route.
  - Session restore: after a reload, or after reopening the installed app, the user is still signed in.
  - **Deviation from plan.csv:** the plan says "verify code", but Gen 3's built-in email verification sends a **link**, not a code. The emailed-code alternative (the email OTP plugin) would delete the account's password the first time it is used, so it doesn't fit. Password reset works the same way, with an emailed link that opens the app's "set a new password" page. Recorded in design.md, and in decisions.md when the slice is done.
- **Backend (Amplify):**
  - Add the Gen 3 backend to the existing app.
  - `amplify.jsonc` `backend.auth`: email and password sign-in, `requireEmailVerification`, and `appName` "Watchlist" (the working name).
  - The local stack runs with `aws amplifygen3 local run` (Docker), with Mailpit catching the auth emails.
  - The browser gets the backend URL and publishable key at build time.
  - The preview deployment of `s01-email-auth` gets a backend branch of its own. Merging to `main` creates production's backend branch.
- **Data (Postgres):** the first migration creates `profiles` (`id` = the auth user's id, `display_name`, `avatar_url`, `country`) with RLS that lets the owner read and write only their own row. The app creates the row the first time a user signs in.
- **Docs:** update the README (local stack, backend environments), `docs/infrastructure.mmd` if anything differs from what is built, and the slice's Status in plan.csv.

## Capabilities

### New Capabilities
- `user-auth`: email-and-password accounts: sign up, email verification, sign in, sign out, password reset, session restore, and routes that need a signed-in user. S2 and S3 extend it with Google and Apple.
- `user-profile`: each user's profile record (display name, avatar, country): when it is created, and who can read and change it. Later slices (public list pages, collaborators) extend who can see it.

### Modified Capabilities
- `deployment`: adds a requirement that each environment's backend (database schema and sign-in settings) deploys with the app. Production and each preview branch get their own users and data, and schema changes reach production only through a merge to `main`.

## Impact

- **New code:**
  - `src/backend.ts` (the client)
  - an auth context and hook
  - auth pages
  - a protected route wrapper
  - the Account page
  - `migrations/`
- **Changed code:**
  - `src/routes.tsx`
  - `AppLayout` (account controls)
  - `vite.config.ts` (`define` for the backend URL and key)
  - `amplify.jsonc` (`backend` block)
  - `.gitignore` (already ignores `.secrets/` and `amplify.local.json`)
- **Dependencies:** `@aws-amplifygen3/backend-client-js`, which brings `auth-js` and `postgrest-js`.
- **AWS:**
  - The app gets a backend.
  - The `preview` environment gets a backend branch for `s01-email-auth`.
  - `production` gets an empty backend branch (its own users) when the change merges to `main`. That needs the user's go-ahead.
  - Auth email goes out from Gen 3's shared no-reply sender, limited to 100 emails per account per day.
- **Local development:** needs Docker running for `aws amplifygen3 local run`.
- **Out of scope:**
  - Google sign-in (S2) and Apple sign-in (S3), including linking an account that already exists for the same email.
  - Editing the profile beyond what sign-up sets. The Account page shows the profile. S5 uses `country` for its country picker, and S13 adds editing (display name, avatar, country).
  - Deleting an account (S13, with the Account API).
  - A custom SMTP sender and branded email templates.
  - Fixing the stale `sw.js` edge cache, which stays in S4 (decisions.md › Open decisions).
