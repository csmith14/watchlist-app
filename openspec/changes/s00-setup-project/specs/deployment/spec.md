# Spec Delta

## Purpose

Defines how code reaches users: production deploys from main, isolated per-branch deploys for in-progress changes, and personal cloud sandboxes for developers.

## ADDED Requirements

### Requirement: Production deploys from main
Every push to the `main` branch SHALL build and deploy the backend and frontend together to the production URL https://watchlist-app.amplify.app/ with no manual steps.

#### Scenario: Merge to main goes live
- **WHEN** a commit is pushed to `main`
- **THEN** a build starts automatically, and on success https://watchlist-app.amplify.app/ serves the new version

### Requirement: Failing checks block a deploy
A build SHALL fail, and leave the previously deployed version serving, if type-checking, linting, unit tests or the production build fail.

#### Scenario: Broken test
- **GIVEN** a commit with a failing unit test is pushed to a deployed branch
- **WHEN** the build runs
- **THEN** the build fails, and the branch's URL keeps serving the last successful version

### Requirement: Change branches get their own deploys
Pushing a change branch named in the project's change-name format (e.g. `s04-title-search`) SHALL create a separate deploy of that branch, with its own URL and backend, that does not affect production. Deleting the branch SHALL remove that deploy.

#### Scenario: Preview a change branch
- **WHEN** a developer pushes a new branch `s04-title-search`
- **THEN** a separate branch deploy is built at its own URL, and production is unchanged

#### Scenario: Branch removed
- **WHEN** the branch `s04-title-search` is deleted from the repository
- **THEN** its branch deploy and backend are removed

### Requirement: Personal developer sandbox
A developer with AWS credentials SHALL be able to deploy a personal backend sandbox from their machine, run the frontend locally against it, and delete it, without affecting branch deploys or other developers.

#### Scenario: Start and stop a sandbox
- **WHEN** a developer runs the documented sandbox command and then the local dev server
- **THEN** a personal backend is deployed, the local app loads against it, and the documented delete command removes it

### Requirement: Secrets stay out of the repository and bundle
Configuration generated per environment (such as `amplify_outputs.json`) and any secret values SHALL NOT be committed to the repository or embedded in the frontend bundle as secrets.

#### Scenario: Generated config is not committed
- **WHEN** a developer runs a sandbox or build that generates `amplify_outputs.json`
- **THEN** git reports the file as ignored
