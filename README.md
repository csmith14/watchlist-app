# Watchlist App

Shared movie and TV watch lists. Anyone can read a list from its link; the owner can invite collaborators who can edit it too. Title details and "where to watch" data come from TMDB.

**Live app:** https://watchlist-app.amplify.app/

> Working name: the final app name hasn't been chosen yet (see `docs/planning/decisions.md`).

## Stack

- **Frontend:** a progressive web app (PWA) built with React, Vite and TypeScript, installable on phones and desktop
- **Backend:** AWS Amplify Gen 2
  - Amplify Hosting
  - Cognito sign-in: email, Google and Sign in with Apple
  - AppSync GraphQL
  - DynamoDB
  - Lambda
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
| Production (`main` branch) | https://watchlist-app.amplify.app/ |
| Per-developer sandbox | Local, via `npx ampx sandbox` |

Amplify Hosting deploys from the Git repo by branch.

## Development workflow

Work is planned and tracked with [OpenSpec](https://github.com/Fission-AI/OpenSpec). Each OpenSpec change delivers one slice from `plan.csv` and is named with its two-digit slice ID and a short title, in lowercase, for example `s00-setup-project` or `s04-title-search`. The work for each change happens on a feature branch with the same name as the change. The rules for proposals, specs, designs and tasks are in [`openspec/config.yaml`](openspec/config.yaml).

```sh
openspec list              # changes in progress
openspec show <change>     # view a change
openspec validate --all    # check changes and specs
```

## Getting started

```sh
npm install
npx ampx sandbox           # deploy a personal cloud sandbox
```

The frontend app is not set up yet: it arrives in slice S0.

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB. Watch-provider data is supplied by JustWatch.
