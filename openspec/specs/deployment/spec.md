# deployment Specification

## Purpose

Defines how code reaches users: production deploys from main, preview deploys for in-progress change branches, checks that block a broken deploy, and running the same checks locally.

## Requirements

### Requirement: Production deploys from main
Every push to the `main` branch SHALL build and deploy the app to the production URL https://watchlist-app.amplify.app/ with no manual steps.

#### Scenario: Merge to main goes live
- **WHEN** a commit is pushed to `main`
- **THEN** a build starts automatically, and on success https://watchlist-app.amplify.app/ serves the new version

### Requirement: Failing checks block a deploy
A build SHALL fail, and leave the previously deployed version serving, if type-checking, linting, unit tests or the production build fail.

#### Scenario: Broken test
- **GIVEN** a commit with a failing unit test is pushed to a deployed branch
- **WHEN** the build runs
- **THEN** the build fails, and the environment's URL keeps serving the last successful version

### Requirement: Change branches deploy to preview, not production
Pushing a change branch named in the project's change-name format (e.g. `s04-title-search`) SHALL deploy it to the preview environment, at a URL of its own, without changing what production serves.

#### Scenario: Preview a change branch
- **WHEN** a developer pushes the branch `s04-title-search`
- **THEN** a preview deployment is built and reachable at its own URL, and https://watchlist-app.amplify.app/ is unchanged

#### Scenario: Other branches are not deployed
- **WHEN** a developer pushes a branch that is not in the change-name format, such as `chore/tidy-readme`
- **THEN** no deployment starts

### Requirement: Same checks run locally
A developer SHALL be able to run, from a clean checkout, the same install and build commands the deploy runs, and get the same pass or fail result.

#### Scenario: Local check before pushing
- **WHEN** a developer runs the documented install and CI build commands locally
- **THEN** the typecheck, lint, unit tests and build run in the same order as in the deploy, and the command fails if any of them fails

### Requirement: Secrets and local state stay out of the repository
Secret values and machine-local platform state SHALL NOT be committed to the repository or embedded in the frontend bundle.

#### Scenario: Local platform files are ignored
- **WHEN** a developer's tools create `.secrets/`, `amplify.local.json` or `.amplify/` in the project
- **THEN** git reports them as ignored
