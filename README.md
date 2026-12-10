# Watchlist App

Shared movie and TV watch lists. Anyone can read a list from its link; the owner can invite collaborators who can edit it too. Title details and "where to watch" data come from TMDB.

**Live app:** https://watchlist-app.amplify.app/

> Working name: the final app name hasn't been chosen yet (see `docs/planning/decisions.md`).

## Stack

- **Frontend:** a progressive web app (PWA) built with React, Vite and TypeScript, installable on phones and desktop
- **Platform:** AWS Amplify Gen 3 (`aws amplifygen3`, settings in [`amplify.jsonc`](amplify.jsonc))
  - Hosting with Git-based deploys
  - Built-in sign-in: email, Google and Sign in with Apple (from S1)
  - Managed Postgres with row level security, reached through the Data API (from S1)
  - A small Node API under `/api` for server-side code such as the TMDB proxy (from S4)
- **Data:** TMDB for title metadata and watch providers (provider data from JustWatch)

## Docs

| File | What's in it |
| --- | --- |
| [`docs/planning/plan.csv`](docs/planning/plan.csv) | Delivery plan as vertical slices S0–S15, with dependencies and "done when" criteria |
| [`docs/planning/decisions.md`](docs/planning/decisions.md) | Product, data, platform and auth decisions with rationale, plus open decisions |
| [`docs/infrastructure.mmd`](docs/infrastructure.mmd) | Architecture diagram (Mermaid) |

## Environments

| Environment | URL |
| --- | --- |
| `production` (tracks `main`) | https://watchlist-app.amplify.app/ |
| `preview` (tracks change branches) | Each push gets its own URL; run `aws amplifygen3 deployment list` to find it |
| Local | `npm run dev`; from S1, `aws amplifygen3 local run` (needs Docker) starts a local backend and the dev server together |

- A push to a tracked branch deploys automatically. Merging to `main` is what releases to production.
- The build runs `npm run build:ci`: typecheck, lint, unit tests, then the Vite build. If any step fails, the deploy fails and the previous version keeps serving.
- Once the app has a backend (S1), each git branch in `preview` gets its own empty database with the migrations applied. Production data is never shared with previews.
- This is a Gen 3 app: don't use the Gen 2 tools (`npx ampx`, `aws amplify`) here.

## Development workflow

Work is planned and tracked with [OpenSpec](https://github.com/Fission-AI/OpenSpec). Each OpenSpec change delivers one slice from `plan.csv` and is named with its two-digit slice ID and a short title, in lowercase, for example `s00-setup-project` or `s04-title-search`. The work for each change happens on a feature branch with the same name as the change. The rules for proposals, specs, designs and tasks are in [`openspec/config.yaml`](openspec/config.yaml).

```sh
openspec list              # changes in progress
openspec show <change>     # view a change
openspec validate --all    # check changes and specs
```

## Getting started

Requires Node 24 (see `.nvmrc`; Amplify builds also run on Node 24).

```sh
npm ci
npm run dev          # local dev server at http://localhost:5173
npm run test         # unit tests in watch mode (add -- --run for a single run)
npm run build:ci     # what the Amplify build runs: typecheck, lint, tests, build
npm run preview      # serve the production build locally (service worker active)
npm run icons        # regenerate icons after changing public/icon.svg
```

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB. Watch-provider data is supplied by JustWatch.
