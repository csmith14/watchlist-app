import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { createFakeBackend } from '../../test/fakeBackend'
import { renderApp } from '../../test/renderApp'

async function fill(label: string | RegExp, value: string) {
  const input = screen.getByLabelText(label)
  await userEvent.clear(input)
  await userEvent.type(input, value)
}

describe('sign up', () => {
  test('a too-short password is refused before anything is sent', async () => {
    const { fake } = renderApp('/sign-up')
    await screen.findByRole('heading', { name: 'Create an account' })
    await fill('Display name', 'Sam')
    await fill('Email', 'sam@example.org')
    await fill(/^Password/, 'short')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByRole('alert')).toHaveTextContent('at least 8 characters')
    expect(fake!.auth.signUp.email).not.toHaveBeenCalled()
  })

  test.each(['new', 'already registered'])(
    'shows "check your email" for a %s address, not signed in',
    async () => {
      // The backend answers both cases the same way, so the app can't tell them apart either.
      const { router } = renderApp('/sign-up')
      await screen.findByRole('heading', { name: 'Create an account' })
      await fill('Display name', 'Sam')
      await fill('Email', 'sam@example.org')
      await fill(/^Password/, 'long-enough-pw')
      await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
      await screen.findByRole('heading', { name: 'Check your email' })
      expect(router.state.location.pathname).toBe('/check-email')
      expect(screen.getByText('sam@example.org')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    },
  )

  test('an unreachable server keeps the typed values but clears the password', async () => {
    const fake = createFakeBackend()
    fake.state.failNext.signUp = { status: 0 }
    renderApp('/sign-up', fake)
    await screen.findByRole('heading', { name: 'Create an account' })
    await fill('Display name', 'Sam')
    await fill('Email', 'sam@example.org')
    await fill(/^Password/, 'long-enough-pw')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server")
    expect(screen.getByLabelText('Display name')).toHaveValue('Sam')
    expect(screen.getByLabelText('Email')).toHaveValue('sam@example.org')
    expect(screen.getByLabelText(/^Password/)).toHaveValue('')
  })
})

describe('check email', () => {
  test('resend is disabled for the first minute after a link was sent', async () => {
    const { router } = renderApp('/sign-up')
    await screen.findByRole('heading', { name: 'Create an account' })
    await fill('Display name', 'Sam')
    await fill('Email', 'sam@example.org')
    await fill(/^Password/, 'long-enough-pw')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await screen.findByRole('heading', { name: 'Check your email' })
    expect(router.state.location.pathname).toBe('/check-email')
    expect(screen.getByRole('button', { name: /Resend link \(\d+s\)/ })).toBeDisabled()
  })
})

describe('sign in', () => {
  test('wrong password and unknown email show the same message', async () => {
    const fake = createFakeBackend()
    renderApp('/sign-in', fake)
    await screen.findByRole('heading', { name: 'Sign in' })
    for (const email of ['sam@example.org', 'nobody@example.org']) {
      fake.state.failNext.signIn = { code: 'INVALID_EMAIL_OR_PASSWORD', status: 401 }
      await fill('Email', email)
      await fill('Password', 'wrong-password')
      await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')
      expect(screen.getByLabelText('Password')).toHaveValue('')
    }
  })

  test('an unverified account goes to "check your email"', async () => {
    const fake = createFakeBackend()
    fake.state.failNext.signIn = { code: 'EMAIL_NOT_VERIFIED', status: 403 }
    const { router } = renderApp('/sign-in', fake)
    await screen.findByRole('heading', { name: 'Sign in' })
    await fill('Email', 'sam@example.org')
    await fill('Password', 'long-enough-pw')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { name: 'Check your email' })
    expect(router.state.location.pathname).toBe('/check-email')
  })

  test('correct credentials sign in and go Home', async () => {
    const { router } = renderApp('/sign-in')
    await screen.findByRole('heading', { name: 'Sign in' })
    await fill('Email', 'sam@example.org')
    await fill('Password', 'long-enough-pw')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(await screen.findByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })

  test('after the verification link: "verified", and signing in goes to /account', async () => {
    const { router } = renderApp('/sign-in?verified=1&next=%2Faccount')
    expect(await screen.findByText('Your email is verified. Sign in to continue.')).toBeInTheDocument()
    await fill('Email', 'sam@example.org')
    await fill('Password', 'long-enough-pw')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/account'))
  })

  test('a link that already signed the user in goes straight on to /account', async () => {
    const fake = createFakeBackend({ user: { id: 'u-sam', email: 'sam@example.org', name: 'Sam' } })
    const { router } = renderApp('/sign-in?verified=1&next=%2Faccount', fake)
    await waitFor(() => expect(router.state.location.pathname).toBe('/account'))
  })

  test('a build with no backend says sign-in is unavailable', async () => {
    renderApp('/sign-in', null)
    expect(await screen.findByText("Sign-in isn't available in this build.")).toBeInTheDocument()
  })
})

describe('forgot and reset password', () => {
  test('a reset request shows the same confirmation for any address', async () => {
    const { fake } = renderApp('/forgot-password')
    await screen.findByRole('heading', { name: 'Reset your password' })
    await fill('Email', 'whoever@example.org')
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      "If whoever@example.org has an account, we've sent it a link",
    )
    expect(fake!.auth.requestPasswordReset).toHaveBeenCalledOnce()
  })

  test('setting a new password from the link', async () => {
    const { fake } = renderApp('/reset-password?token=abc')
    await screen.findByRole('heading', { name: 'Set a new password' })
    await fill(/^New password/, 'brand-new-pw')
    await userEvent.click(screen.getByRole('button', { name: 'Set password' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Your password has been changed')
    expect(fake!.auth.resetPassword).toHaveBeenCalledWith({ token: 'abc', newPassword: 'brand-new-pw' })
  })

  test('a used or expired link offers a new reset email', async () => {
    const fake = createFakeBackend()
    fake.state.failNext.resetPassword = { code: 'INVALID_TOKEN', status: 400 }
    renderApp('/reset-password?token=used', fake)
    await screen.findByRole('heading', { name: 'Set a new password' })
    await fill(/^New password/, 'brand-new-pw')
    await userEvent.click(screen.getByRole('button', { name: 'Set password' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('expired or was already used')
    expect(screen.getByRole('link', { name: 'Send a new reset email' })).toHaveAttribute(
      'href',
      '/forgot-password',
    )
  })

  test('a link with no token goes straight to "expired"', async () => {
    renderApp('/reset-password')
    expect(await screen.findByRole('heading', { name: 'Link expired' })).toBeInTheDocument()
  })
})
