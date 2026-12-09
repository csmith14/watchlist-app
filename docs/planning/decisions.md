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
| Call TMDB through a Lambda proxy | Keeps the API key out of the PWA bundle and gives one place for rate limiting and attribution logic. |
| Deep links to streaming apps deferred; Watchmode or Streaming Availability API are the upgrade path | TMDB gives provider names/logos only. Both alternatives accept TMDB IDs, so adding one later is a single extra lookup. |

## Platform and architecture

| Decision | Rationale |
| --- | --- |
| Ship a PWA first as the proof of concept | One codebase, installable on Android/iOS/desktop, no app-store review. Can be wrapped with Capacitor later for store releases. |
| AWS Amplify Gen 2 (Option 1): Amplify Hosting, Cognito, AppSync, DynamoDB, Lambda | Fastest path; built-in per-model auth rules cover public-read / member-write. Chosen over a hand-built serverless stack (more code) and Postgres/RDS (higher cost floor and setup). |
| Accept DynamoDB's query limits for now | Core flows (my lists, a list's items, a list's members) are key lookups. Text search, popularity sorting and aggregates will need extra work (OpenSearch, counters, or Amplify's SQL data source) if "discover public lists" becomes central. |
| Membership stored in a `ListMember` table (`listId`, `userId`, `role`) with an index on `userId` | An `editors` array on List can't be indexed, so "lists I can edit" needs its own table. |
| Use the invite-link (token) flow rather than email invites | Invitee may not have an account yet; link works across sign-in methods. Tokens are single-use and expire. |

## Authentication

| Decision | Rationale |
| --- | --- |
| Managed auth with Amazon Cognito (via Amplify), not hand-rolled | Handles passwords, sessions, verification and OAuth securely with little code. |
| Sign-in methods: email, Google, and Sign in with Apple | Google is the most-used social login. Apple is typically required by Apple when an app offers third-party logins (verify current App Review Guidelines), and is cheap to add alongside Google. |
| Skip Meta/Facebook login | More setup (app review, business verification) and declining use for sign-in. |
| Use the OAuth redirect flow, not popups | Popups can break inside an installed iOS PWA. |
| Save Apple's name on first sign-in; handle "Hide My Email" relay addresses | Apple only sends the user's name once. |

## Delivery plan

| Decision | Rationale |
| --- | --- |
| Plan as vertical slices (frontend + backend + data per slice), S0–S15 | Each slice ships something usable end to end. Tracked in the "Watchlist App Slice Plan" Sheet. |
| MVP = S0–S10 (setup, auth ×3, search, detail, lists, items, public pages, invites, collaborator editing); Next = S11–S14; Later = S15 | Gets the sharing differentiator working before polish. Apple sign-in (S3) blocks nothing and can slip if Apple Developer setup is slow. |

## Open decisions

- **How collaborators get write access to list items (affects S7 and S10).** Amplify's built-in rules only check fields on the record being written, so they can't look up the parent list's editors. Options:
  1. **Custom AppSync resolver that checks `ListMember` before item writes** (leaning this way). One source of truth; adding/removing an editor is one write and takes effect immediately. Cost: one extra lookup per write and a few custom resolvers.
  2. **Store items as an array on the List record**, with one `editors` field on the list. No custom code, but every edit rewrites the whole list, concurrent edits can overwrite each other without version checks, and there's no "lists containing this title" index.
  3. ~~Copy `editors` onto every ListItem (`ownersDefinedIn`)~~. Rejected: copies drift out of sync through partial updates, races with new items, lost updates, and client tampering unless field-level rules lock the field.
- **App name.** Shortlist: Reelist, Couch Club, Co-Watch, Marquee, Cuecard, Next Up. Check app stores, domains and trademarks before choosing.
