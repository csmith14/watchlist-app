import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { createFakeBackend } from '../test/fakeBackend'
import { renderApp } from '../test/renderApp'

const sam = { id: 'u-sam', email: 'sam@example.org', name: 'Sam' }

describe('protected routes', () => {
  test('shows "Checking sign-in…" rather than the signed-out view while checking', () => {
    renderApp('/account', createFakeBackend({ user: sam }))
    expect(screen.getByRole('status')).toHaveTextContent('Checking sign-in…')
  })

  test('a signed-out visitor is sent to sign in, then back to /account', async () => {
    const { router } = renderApp('/account')
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
    expect(router.state.location.search).toBe('?next=%2Faccount')
    await userEvent.type(screen.getByLabelText('Email'), 'sam@example.org')
    await userEvent.type(screen.getByLabelText('Password'), 'long-enough-pw')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/account'))
    expect(await screen.findByRole('heading', { name: 'Account' })).toBeInTheDocument()
  })

  test('a signed-in user sees the Account page with their profile and email', async () => {
    renderApp('/account', createFakeBackend({ user: sam }))
    expect(await screen.findByRole('heading', { name: 'Account' })).toBeInTheDocument()
    expect(await screen.findByText('Sam', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText('sam@example.org')).toBeInTheDocument()
  })

  test('the Account page says when the profile is not set up yet', async () => {
    const fake = createFakeBackend({ user: sam })
    fake.state.profilesDown = true
    renderApp('/account', fake)
    expect(await screen.findByText('Profile not set up yet')).toBeInTheDocument()
  })

  test.each(['//evil.example', 'https://evil.example', 'javascript:alert(1)'])(
    'a next of %s sends the user Home after sign-in',
    async (next) => {
      const { router } = renderApp(`/sign-in?next=${encodeURIComponent(next)}`)
      await screen.findByRole('heading', { name: 'Sign in' })
      await userEvent.type(screen.getByLabelText('Email'), 'sam@example.org')
      await userEvent.type(screen.getByLabelText('Password'), 'long-enough-pw')
      await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
      await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    },
  )
})
