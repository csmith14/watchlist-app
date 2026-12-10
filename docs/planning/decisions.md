# Watchlist App: Decisions and Rationale

_Recorded 2026-12-09_

## Product scope

| Decision | Rationale |
| --- | --- |
| Personal movie/TV watch lists that can be shared and edited together | Core idea. Existing apps (Letterboxd, Trakt, JustWatch, Simkl) are strong at tracking but weak at easy group lists. |
| Non-commercial for now ("make something useful") | Keeps free API tiers (TMDB, Watchmode free plan) available. Revisit licensing before any monetization. |
| All lists are publicly readable by everyone, including signed-out visitors | Simplest sharing model: a list link just works. |
| Owners can invite collaborators; owner and collaborators both get write access | Shared lists are the differentiator. Only the owner can rename/delete the list and manage members. |
| Watched status is per person, not per list | Collaborators watch at different times; one person marking a title watched shouldn't change it for others. |
| Support list import/export (later) | Users have been burned by trackers shutting down (TV Time reportedly closed in July 2026), so portability builds trust. |

## Data sources

| Decision | Rationale |
| --- | --- |
| TMDB for title metadata and "where to watch" | Free for non-commercial use, broad catalog, and its watch-providers endpoint covers streaming/rent/buy per country. |
| Credit TMDB in an About/Credits screen and JustWatch wherever provider data is shown | Required by TMDB's terms; JustWatch attribution is required for watch-provider data or API access can be revoked. |
| Store only `tmdb_id` + `media_type` on list items; fetch details on demand | Stays within TMDB's caching limits and keeps the option to add other APIs keyed on the same ID. |
| Call TMDB through a server-side proxy: a small Node API under `/api`, deployed with the app by Amplify Gen 3's Node.js adapter | Keeps the API key out of the PWA bundle (it is an Amplify secret read at runtime) and gives one place for rate limiting and attribution logic. Gen 3 has no standalone Lambda functions; the adapter serves `/api/*` from the server and everything else from the static `dist` build. |
| Deep links to streaming apps deferred; Watchmode or Streaming Availability API are the upgrade path | TMDB gives provider names/logos only. Both alternatives accept TMDB IDs, so adding one later is a single extra lookup. |

## Platform and architecture

| Decision | Rationale |
| --- | --- |
| Ship a PWA first as the proof of concept | One codebase, installable on Android/iOS/desktop, no app-store review. Can be wrapped with Capacitor later for store releases. |
| AWS Amplify **Gen 3** (`aws amplifygen3`, `amplify.jsonc`): hosting, built-in sign-in, a managed Postgres backend with row level security (RLS), and a Node API for server-side code. Production is https://watchlist-app.amplify.app | _Changed 2026-12-09 from Gen 2 (Cognito, AppSync, DynamoDB, Lambda)_. The app was created on Gen 3, which AWS recommends for new web apps; it keeps the production URL; RLS policies express public-read / owner-and-member-write directly in SQL (resolving the collaborator-write open decision below); Postgres removes DynamoDB's query limits for text search, sorting and counts; Google and Apple sign-in are configuration. Gen 2 and Gen 3 CLIs are never mixed in this repo. |
| Accept Gen 3's limits | No realtime subscriptions or WebSockets (S11 live updates use polling instead), no Lambda triggers (profile creation happens on first sign-in in app or server code), no standalone serverless functions (server code runs in the Node API), and no custom response headers for static files. On the free plan an unused backend pauses after 7 days and must be resumed. |
| One preview environment that tracks change branches; production tracks `main` | Each pushed change branch deploys to `preview` with its own URL and its own backend branch (an empty database with migrations applied), so changes never share data with production. _S0, 2026-12-10:_ preview tracks only the patterns of slices in flight (`s0*`, `s1*`; Gen 3 allows only a trailing `*`) on push, not pull requests, because building fork pull requests would run other people's code in the account. Add patterns as later slices start. |
| Vite + React + TypeScript in one package at the repo root, with React Router | _S0._ Vite is the simplest PWA build and Gen 3 detects it. React Router's data router (`createBrowserRouter`) gives a layout route for the app shell and a `*` not-found route; tests use `createMemoryRouter` with the same routes. |
| `vite-plugin-pwa` with `generateSW` and `registerType: 'autoUpdate'` | _S0._ Workbox precaches the build and a new release takes over on the next load with no update prompt, which is fine while there is no unsaved user state. Icons are generated from one SVG with `@vite-pwa/assets-generator` (`npm run icons`). |
| `npm run build:ci` (typecheck, lint, tests, then build) is the Gen 3 build command | _S0._ A failing check fails the deployment, and production keeps serving the previous release. Developers run the same command locally. |
| Membership stored in a `list_members` table (`list_id`, `user_id`, `role`) with an index on `user_id` | An `editors` array on a list can't be indexed or checked cleanly by RLS, so "lists I can edit" and write checks need their own table. |
| Use the invite-link (token) flow rather than email invites | Invitee may not have an account yet; link works across sign-in methods. Tokens are single-use and expire. |

## Authentication

| Decision | Rationale |
| --- | --- |
| Managed auth with Amplify Gen 3's built-in sign-in (`backend.auth` in `amplify.jsonc`), not hand-rolled | Handles passwords, sessions, verification and OAuth securely with little code. _Changed 2026-12-09 from Cognito along with the move to Gen 3._ Email verification is off by default in Gen 3, so turn on `requireEmailVerification`. |
| Sign-in methods: email, Google, and Sign in with Apple | Google is the most-used social login. Apple is typically required by Apple when an app offers third-party logins (verify current App Review Guidelines), and is cheap to add alongside Google. |
| Skip Meta/Facebook login | More setup (app review, business verification) and declining use for sign-in. |
| Use the OAuth redirect flow, not popups | Popups can break inside an installed iOS PWA. Gen 3's social sign-in is a redirect to the provider and back to `<backend>/auth/callback/<provider>`. |
| Save Apple's name on first sign-in; handle "Hide My Email" relay addresses | Apple only sends the user's name once. |

## Delivery plan

| Decision | Rationale |
| --- | --- |
| Plan as vertical slices (frontend + backend + data per slice), S0–S15 | Each slice ships something usable end to end. Tracked in the "Watchlist App Slice Plan" Sheet. |
| MVP = S0–S10 (setup, auth ×3, search, detail, lists, items, public pages, invites, collaborator editing); Next = S11–S14; Later = S15 | Gets the sharing differentiator working before polish. Apple sign-in (S3) blocks nothing and can slip if Apple Developer setup is slow. |

## Open decisions

- ~~**How collaborators get write access to list items (affects S7 and S10).**~~ _Resolved 2026-12-09 by the move to Gen 3:_ RLS policies on `list_items` allow a write when the caller owns the parent list or has a row in `list_members` for it. That keeps one source of truth, and adding or removing an editor takes effect on the next write. The Gen 2 options this replaces were a custom AppSync resolver checking `ListMember` (the leading option), items stored as an array on the list, and copying `editors` onto every item (`ownersDefinedIn`, already rejected). The member check needs a small `SECURITY DEFINER` helper in a private schema, so members can see each other without a recursive policy; S10 designs it.
- **Stale service worker on the Gen 3 edge (fix in S4).** _Found 2026-12-10 in S0._ Gen 3 caches static files at the edge for a year and its purge after a deploy is best-effort; it can't set `Cache-Control` on static files. One edge kept serving the old `sw.js` for over 10 hours, so an installed app there never saw the new release. Accepted for now because there is no user data. Plan: when S4 adds the Node adapter, serve `/sw.js` (and check `index.html`) from it with `Cache-Control: no-store`, and verify a deploy reaches an installed app on production.
- **App name.** Shortlist: Reelist, Couch Club, Co-Watch, Marquee, Cuecard, Next Up. Check app stores, domains and trademarks before choosing.
