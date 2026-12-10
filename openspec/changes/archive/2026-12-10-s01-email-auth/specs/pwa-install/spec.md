# pwa-install

## MODIFIED Requirements

### Requirement: Installed app picks up new releases
An installed app SHALL run the newest deployed version whenever it is opened or reloaded while online, without the user having to reinstall it, hard-refresh it, or reload it more than once. Which version runs SHALL NOT depend on what the hosting edge cache holds for the service worker script or `index.html`. When the device is offline, the app SHALL still open, using the last version it loaded.

#### Scenario: New version after a deploy
- **GIVEN** the app is installed and a new version has been deployed since it was last opened
- **WHEN** the user opens the app while online
- **THEN** the newer version is running

#### Scenario: Emailed link after a deploy
- **GIVEN** a browser that has the app's service worker from an earlier version
- **WHEN** the user opens a link from an auth email after a new version was deployed
- **THEN** the page that opens is the newer version

#### Scenario: Offline launch
- **GIVEN** the app was opened at least once while online
- **WHEN** the user opens it, or any page of it, with no network connection
- **THEN** the app's layout and pages render from the last version it loaded
