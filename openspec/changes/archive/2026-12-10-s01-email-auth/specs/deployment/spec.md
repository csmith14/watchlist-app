# deployment

## ADDED Requirements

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
