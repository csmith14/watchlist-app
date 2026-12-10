import { act, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { createFakeBackend, type FakeBackend } from '../test/fakeBackend'
import { useAuth, type AuthContextValue } from './authContext'
import { AuthProvider } from './AuthProvider'

const sam = { id: 'u-sam', email: 'sam@example.org', name: 'Sam' }

function renderProvider(fake: FakeBackend | null) {
  const current: { auth?: AuthContextValue } = {}
  function Probe() {
    const auth = useAuth()
    current.auth = auth
    return (
      <p>
        {auth.status} {auth.profileStatus} {auth.profile?.display_name ?? '-'}
      </p>
    )
  }
  const getBackend = () => fake?.client ?? null
  render(
    <AuthProvider getBackend={getBackend}>
      <Probe />
    </AuthProvider>,
  )
  return () => current.auth!
}

describe('AuthProvider session state', () => {
  test('is "unavailable" in a build with no backend', () => {
    const auth = renderProvider(null)
    expect(auth().status).toBe('unavailable')
  })

  test('starts "checking", then restores a saved session as "signedIn"', async () => {
    const fake = createFakeBackend({ user: sam })
    const auth = renderProvider(fake)
    expect(auth().status).toBe('checking')
    await waitFor(() => expect(auth().status).toBe('signedIn'))
    expect(auth().user).toEqual(sam)
  })

  test('with no saved session, ends "signedOut"', async () => {
    const auth = renderProvider(createFakeBackend())
    await waitFor(() => expect(auth().status).toBe('signedOut'))
    expect(auth().user).toBeNull()
  })

  test('sign in moves to "signedIn"; sign out back to "signedOut"', async () => {
    const fake = createFakeBackend()
    const auth = renderProvider(fake)
    await waitFor(() => expect(auth().status).toBe('signedOut'))
    await act(async () => {
      expect(await auth().signIn({ email: 'sam@example.org', password: 'secret-pw' })).toEqual({ ok: true })
    })
    expect(auth().status).toBe('signedIn')
    await act(async () => {
      await auth().signOut()
    })
    expect(auth().status).toBe('signedOut')
    expect(auth().profile).toBeNull()
  })

  test('re-checks the session when the app returns to the foreground (signed out elsewhere)', async () => {
    const fake = createFakeBackend({ user: sam })
    const auth = renderProvider(fake)
    await waitFor(() => expect(auth().status).toBe('signedIn'))
    fake.state.user = null
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await waitFor(() => expect(auth().status).toBe('signedOut'))
  })

  test('an unreachable backend during a re-check keeps the user signed in', async () => {
    const fake = createFakeBackend({ user: sam })
    const auth = renderProvider(fake)
    await waitFor(() => expect(auth().status).toBe('signedIn'))
    fake.state.failNext.getSession = { status: 0 }
    await act(async () => {
      await auth().refresh()
    })
    expect(auth().status).toBe('signedIn')
  })
})

describe('AuthProvider actions', () => {
  test('sign-up asks for the verification link to come back to sign-in, then /account', async () => {
    const fake = createFakeBackend()
    const auth = renderProvider(fake)
    await waitFor(() => expect(auth().status).toBe('signedOut'))
    await act(async () => {
      await auth().signUp({ name: 'Sam', email: 'sam@example.org', password: 'secret-pw' })
    })
    expect(fake.auth.signUp.email).toHaveBeenCalledWith({
      name: 'Sam',
      email: 'sam@example.org',
      password: 'secret-pw',
      callbackURL: `${window.location.origin}/sign-in?verified=1&next=%2Faccount`,
    })
    expect(auth().status).toBe('signedOut')
  })

  test('password reset links come back to /reset-password', async () => {
    const fake = createFakeBackend()
    const auth = renderProvider(fake)
    await waitFor(() => expect(auth().status).toBe('signedOut'))
    await act(async () => {
      await auth().requestPasswordReset('sam@example.org')
    })
    expect(fake.auth.requestPasswordReset).toHaveBeenCalledWith({
      email: 'sam@example.org',
      redirectTo: `${window.location.origin}/reset-password`,
    })
  })

  test.each([
    ['INVALID_EMAIL_OR_PASSWORD', 401, 'Email or password is incorrect.'],
    ['EMAIL_NOT_VERIFIED', 403, "Verify your email first. We've sent you a new link."],
    [undefined, 0, "Can't reach the server. Check your connection and try again."],
  ])('a failed sign-in (%s) returns a plain message and stays signed out', async (code, status, message) => {
    const fake = createFakeBackend()
    const auth = renderProvider(fake)
    await waitFor(() => expect(auth().status).toBe('signedOut'))
    fake.state.failNext.signIn = { code, status }
    let result
    await act(async () => {
      result = await auth().signIn({ email: 'sam@example.org', password: 'wrong-pw' })
    })
    expect(result).toEqual({ ok: false, code, message })
    expect(auth().status).toBe('signedOut')
  })

  test('every action reports "unavailable" in a build with no backend', async () => {
    const auth = renderProvider(null)
    const result = await auth().signIn({ email: 'a@b.c', password: 'secret-pw' })
    expect(result).toMatchObject({ ok: false, code: 'BACKEND_NOT_CONFIGURED' })
  })
})

describe('profile on first sign-in', () => {
  test('creates the profile from the account name, once per sign-in', async () => {
    const fake = createFakeBackend({ user: sam })
    const auth = renderProvider(fake)
    await waitFor(() => expect(auth().profileStatus).toBe('ready'))
    expect(auth().profile).toMatchObject({ id: 'u-sam', display_name: 'Sam', avatar_url: null, country: null })
    expect(fake.upsert).toHaveBeenCalledTimes(1)
    expect(fake.upsert).toHaveBeenCalledWith(
      { id: 'u-sam', display_name: 'Sam' },
      { onConflict: 'id', ignoreDuplicates: true },
    )
    // Later session checks on the same load don't repeat it.
    await act(async () => {
      await auth().refresh()
    })
    expect(fake.upsert).toHaveBeenCalledTimes(1)
  })

  test("doesn't overwrite an existing profile", async () => {
    const fake = createFakeBackend({
      user: sam,
      profiles: [{ id: 'u-sam', display_name: 'Sammy', avatar_url: null, country: 'GB' }],
    })
    const auth = renderProvider(fake)
    await waitFor(() => expect(auth().profileStatus).toBe('ready'))
    expect(auth().profile).toMatchObject({ display_name: 'Sammy', country: 'GB' })
  })

  test('falls back to the email local part when the account has no name', async () => {
    const fake = createFakeBackend({ user: { id: 'u-2', email: 'pat@example.org', name: '' } })
    const auth = renderProvider(fake)
    await waitFor(() => expect(auth().profileStatus).toBe('ready'))
    expect(auth().profile?.display_name).toBe('pat')
  })

  test('a failure leaves the user signed in, and a retry creates it', async () => {
    const fake = createFakeBackend({ user: sam })
    fake.state.profilesDown = true
    const auth = renderProvider(fake)
    await waitFor(() => expect(auth().profileStatus).toBe('missing'))
    expect(auth().status).toBe('signedIn')
    fake.state.profilesDown = false
    await act(async () => {
      await auth().ensureProfile()
    })
    expect(auth().profileStatus).toBe('ready')
    expect(screen.getByText('signedIn ready Sam')).toBeInTheDocument()
  })
})
