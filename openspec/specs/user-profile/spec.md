# user-profile Specification

## Purpose

Gives every account a profile record holding what the app shows about a user and the preferences it needs: display name, avatar and country. Defines when the record is created and who may read and change it.

## Requirements

### Requirement: Profile created on first sign-in
Every account SHALL have exactly one profile record, created the first time the user is signed in. The record's id SHALL be the account's id, and its display name SHALL start as the name given at sign-up. Avatar and country SHALL start empty.

#### Scenario: First sign-in creates the profile (plan.csv S1 "Done when")
- **GIVEN** a new user who registered by email as "Sam" and verified the address
- **WHEN** they are signed in for the first time
- **THEN** a profile record exists with their account id and display name "Sam", and with no avatar or country

#### Scenario: Later sign-ins don't duplicate it
- **GIVEN** a user who already has a profile record
- **WHEN** they sign in again, on the same or another device
- **THEN** there is still exactly one profile record for them, and its values are unchanged

#### Scenario: Profile creation fails
- **WHEN** the profile record can't be created during sign-in (for example, the backend is briefly unavailable)
- **THEN** the user stays signed in, and the app tries again the next time it loads, or when the Account page is opened

### Requirement: Only the owner reads and writes their profile
A user SHALL be able to read and change only their own profile record. Authorization: owner reads and writes their own row; other signed-in users and guests can neither read nor change it. No one SHALL be able to create a profile for another account, change a profile's id, or delete a profile through the app's data access.

#### Scenario: Owner reads their profile
- **GIVEN** a signed-in user
- **WHEN** they open the Account page
- **THEN** it shows their display name and email address

#### Scenario: Another user's profile is hidden
- **GIVEN** two signed-in users A and B
- **WHEN** A requests B's profile record through the data API
- **THEN** no record is returned and nothing about B is revealed

#### Scenario: Guest can't read profiles
- **WHEN** a signed-out caller requests profile records through the data API
- **THEN** the request is refused or returns no records

#### Scenario: Can't write someone else's profile
- **GIVEN** two signed-in users A and B
- **WHEN** A tries to create a profile with B's id, or to update B's profile
- **THEN** the write is refused and B's profile is unchanged
