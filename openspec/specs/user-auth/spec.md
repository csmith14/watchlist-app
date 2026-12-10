# user-auth Specification

## Purpose

Lets people create an account with their email address and a password, prove they own the address, sign in and out on any device, recover a forgotten password, and keep pages that need an account away from signed-out visitors. Later slices add Google and Apple as further ways into the same accounts.

## Requirements

### Requirement: Sign up with email and password
A signed-out visitor SHALL be able to create an account with a display name, an email address and a password of at least 8 characters. The account SHALL NOT be usable until its email address is verified. The response to a sign-up SHALL NOT reveal whether the address already has an account.

#### Scenario: New visitor signs up
- **GIVEN** a signed-out visitor on the sign-up page
- **WHEN** they enter a display name, an unused email address and a valid password, and submit
- **THEN** the app shows a "check your email" message naming that address, an email with a verification link is sent to it, and the visitor is not signed in

#### Scenario: Password too short
- **WHEN** a visitor submits the sign-up form with a password shorter than 8 characters
- **THEN** no account is created and the form says the password is too short

#### Scenario: Address already registered
- **GIVEN** an account already exists for `sam@example.org`
- **WHEN** a visitor signs up with `sam@example.org`
- **THEN** the app shows the same "check your email" message as for a new address, no second account is created, and the existing account is unchanged

### Requirement: Verify the email address
Opening the verification link from the sign-up email SHALL mark the address verified and open the app's sign-in page, which says the address is verified; signing in from there SHALL take the user to their Account page. If the backend has already signed the user in when the link opens the app, the app SHALL go straight to the Account page. An unverified account SHALL NOT be able to sign in.

#### Scenario: Open the verification link
- **GIVEN** a user who signed up and has not verified
- **WHEN** they open the verification link from the email
- **THEN** the app's sign-in page opens saying "Your email is verified", and after signing in they are on the Account page

#### Scenario: Link that signs the user in
- **GIVEN** a backend that signs the user in when the verification link is opened
- **WHEN** the link opens the app
- **THEN** the Account page is shown without asking them to sign in

#### Scenario: Sign in before verifying
- **GIVEN** a user who signed up and has not verified
- **WHEN** they try to sign in with the right email and password
- **THEN** they are not signed in, the app says the address needs verifying, and a new verification email is sent (at most one per minute)

### Requirement: Sign in with email and password
A user with a verified account SHALL be able to sign in with their email and password. A failed sign-in SHALL NOT reveal whether the email has an account.

#### Scenario: Correct credentials
- **GIVEN** a verified account
- **WHEN** the user signs in with its email and password
- **THEN** they are signed in and taken to the page they were trying to reach, or Home

#### Scenario: Wrong password or unknown email
- **WHEN** someone signs in with a wrong password, or with an email that has no account
- **THEN** they are not signed in, and both cases show the same message

#### Scenario: Backend unreachable
- **WHEN** a sign-in or sign-up is submitted while the backend can't be reached
- **THEN** the form says the server can't be reached and keeps what was typed (except the password)

### Requirement: Signed in on several devices
A user SHALL be able to be signed in on more than one device or browser at the same time, each with its own session. Signing out on one SHALL NOT sign out the others.

#### Scenario: Two devices (plan.csv S1 "Done when")
- **GIVEN** a new user who registered by email and verified the address
- **WHEN** they sign in on a phone and on a computer
- **THEN** both show them signed in, and their profile record exists

#### Scenario: Sign out on one device
- **GIVEN** a user signed in on two devices
- **WHEN** they sign out on one
- **THEN** that device is signed out and the other stays signed in

### Requirement: Session restore
A signed-in user SHALL stay signed in across page reloads, closing and reopening the browser tab, and relaunching the installed app, until they sign out or the session expires. While the app checks for a session, it SHALL show that it is checking rather than flashing the signed-out view.

#### Scenario: Reload while signed in
- **GIVEN** a signed-in user on the Account page
- **WHEN** they reload the page
- **THEN** the Account page shows again, signed in, without passing through the sign-in page

#### Scenario: Relaunch the installed app
- **GIVEN** a user signed in inside the installed PWA
- **WHEN** they close it and launch it again from the home screen
- **THEN** they are still signed in

### Requirement: Sign out
A signed-in user SHALL be able to sign out from any page. Signing out SHALL end the session on that device and show the signed-out state.

#### Scenario: Sign out from the header
- **GIVEN** a signed-in user
- **WHEN** they choose Sign out in the app header
- **THEN** they are signed out, the header offers Sign in, and opening a protected page sends them to sign in

### Requirement: Reset a forgotten password
A signed-out user SHALL be able to request a password-reset email from the sign-in page and set a new password from the link in it. The request SHALL show the same confirmation whether or not the email has an account.

#### Scenario: Request a reset
- **WHEN** a visitor asks for a password reset for any email address
- **THEN** the app says that, if the address has an account, a reset email has been sent

#### Scenario: Set a new password from the link
- **GIVEN** a user who opened the reset link from their email
- **WHEN** they enter a new password of at least 8 characters and submit
- **THEN** the password is changed, the old one no longer works, and they can sign in with the new one

#### Scenario: Used or expired link
- **WHEN** a user opens a reset link that was already used or has expired
- **THEN** the password is not changed, and the backend's page says the link is invalid

#### Scenario: Link expires while the page is open
- **WHEN** a user submits a new password after the reset link has expired
- **THEN** the password is not changed and the app offers to send a new reset email

### Requirement: Protected routes need a signed-in user
Pages marked as needing an account SHALL be shown only to a signed-in user. A signed-out visitor who opens one SHALL be sent to the sign-in page and, after signing in, returned to the page they asked for. Authorization: signed-in users only; guests are redirected.

#### Scenario: Signed-out visitor opens a protected page
- **GIVEN** a signed-out visitor
- **WHEN** they open `/account` directly
- **THEN** they see the sign-in page, and after signing in they are taken to `/account`

#### Scenario: Signed-in user opens a protected page
- **GIVEN** a signed-in user
- **WHEN** they open `/account`
- **THEN** the Account page is shown

#### Scenario: Return path stays inside the app
- **WHEN** the sign-in page is opened with a return path that points outside the app (another origin, or a `//` path)
- **THEN** after signing in the user is taken to Home instead

### Requirement: Account state in the app header
The app header SHALL show whether the user is signed in. Signed out, it offers Sign in. Signed in, it shows the user's display name, a link to the Account page and Sign out.

#### Scenario: Header when signed in
- **GIVEN** a signed-in user with display name "Sam"
- **WHEN** any page is shown
- **THEN** the header shows "Sam", a link to Account and a Sign out control, and still fits a 320 px wide screen without horizontal scrolling
