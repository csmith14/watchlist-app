# pwa-install Specification

## Purpose

Lets people install the watchlist web app to their phone or desktop home screen and launch it like a native app, without an app store.

## Requirements

### Requirement: Installable on supported browsers
The deployed app SHALL meet browser install criteria (served over HTTPS with a valid web app manifest and an active service worker) so that supporting browsers offer to install it.

#### Scenario: Install on Android Chrome
- **WHEN** a visitor opens the production URL in Chrome on Android
- **THEN** the browser offers "Install app" (or "Add to Home screen" with install), and installing places the app's icon on the home screen

#### Scenario: Add to Home Screen on iOS Safari
- **WHEN** a visitor opens the production URL in Safari on iOS and chooses Share → Add to Home Screen
- **THEN** the app's icon and name appear on the home screen

#### Scenario: Install on desktop Chrome or Edge
- **WHEN** a visitor opens the production URL in desktop Chrome or Edge
- **THEN** the browser shows its install option for the app

### Requirement: Launches as a standalone app
When launched from the home screen, the app SHALL open in standalone display mode (no browser address bar) at the app's start page, using the app's name, icon and theme color.

#### Scenario: Launch from home screen
- **GIVEN** the app is installed on a phone
- **WHEN** the user taps its home-screen icon
- **THEN** the app opens full-screen without browser UI and shows the Home page inside the app layout

### Requirement: Icons for all install surfaces
The app SHALL provide icons for every install surface it targets: Android (including a maskable icon), an Apple touch icon for iOS, and a browser favicon.

#### Scenario: Maskable icon on Android
- **WHEN** the app is installed on an Android device whose launcher crops icons to a shape
- **THEN** the icon fills the shape without being clipped or showing a white border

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
