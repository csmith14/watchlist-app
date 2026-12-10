# app-shell Specification

## Purpose

Provides the shared layout, navigation and route handling that every page of the watchlist PWA is rendered inside, so later slices only add pages.

## Requirements

### Requirement: Shared app layout
Every page SHALL render inside a common layout that shows the app's name, primary navigation, and a main content area for the current page.

#### Scenario: Home page shows the shell
- **WHEN** a visitor opens the app's root URL
- **THEN** the page shows the app name, the primary navigation, and the Home page content in the main area

#### Scenario: Layout persists across navigation
- **GIVEN** a visitor is on the Home page
- **WHEN** they choose "About" in the primary navigation
- **THEN** the About page content replaces the main area without a full page reload, and the app name and navigation stay visible

### Requirement: Deep links resolve to their page
The app SHALL render the matching page when a visitor opens or reloads any known route URL directly, both locally and in the deployed environment.

#### Scenario: Reload on a nested route
- **GIVEN** a visitor is on the About page of the deployed app
- **WHEN** they reload the browser
- **THEN** the About page renders inside the app layout, and the server does not return an error page

### Requirement: Unknown routes show a not-found page
The app SHALL show a not-found page inside the app layout for any URL that does not match a known route, with a link back to Home.

#### Scenario: Visiting an unknown URL
- **WHEN** a visitor opens a URL such as `/does-not-exist`
- **THEN** the app shows a "page not found" message inside the app layout with a link to the Home page

### Requirement: Usable on phone and desktop screens
The app layout SHALL remain usable without horizontal scrolling on viewports from 320 px wide (phones) up to desktop widths.

#### Scenario: Narrow phone viewport
- **WHEN** the app is viewed on a 320 px wide viewport
- **THEN** the app name, navigation and page content are visible and reachable without horizontal scrolling
