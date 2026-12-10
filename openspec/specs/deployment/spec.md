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

### Requirement: Backend deploys with the app
Each deployment SHALL apply the repository's database migrations and sign-in settings to its environment's backend before the new frontend goes live. Production and each preview branch SHALL have their own database and their own user accounts. No data or accounts SHALL be copied between them, and schema changes SHALL reach production only through a merge to `main`.

#### Scenario: Preview branch gets its own backend
- **WHEN** a change branch that adds a migration is pushed
- **THEN** its preview deployment applies the migration to that branch's own database, and production's database and users are unchanged

#### Scenario: Accounts don't cross environments
- **GIVEN** an account created on a preview deployment
- **WHEN** the same email and password are used to sign in on production
- **THEN** the sign-in fails as for an unknown account

#### Scenario: Failed migration blocks the deploy
- **WHEN** a pushed migration fails to apply
- **THEN** the deployment fails, and the environment keeps serving the previous frontend

#### Scenario: Developer runs the backend locally
- **WHEN** a developer with Docker running starts the documented local command from a clean checkout
- **THEN** a local backend starts with the migrations applied and the same sign-in settings, the dev server can sign users in against it, and auth emails are caught locally instead of being sent
