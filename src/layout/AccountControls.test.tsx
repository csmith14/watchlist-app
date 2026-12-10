import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { createFakeBackend } from '../test/fakeBackend'
import { renderApp } from '../test/renderApp'

describe('header account controls', () => {
  test('signed out: offers Sign in', async () => {
    renderApp('/')
    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in')
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
  })

  test('signed in: shows the display name linking to Account, and Sign out', async () => {
    renderApp('/', createFakeBackend({ user: { id: 'u-sam', email: 'sam@example.org', name: 'Sam' } }))
    const account = await screen.findByRole('link', { name: 'Account (Sam)' })
    expect(account).toHaveAttribute('href', '/account')
    expect(account).toHaveTextContent('Sam')
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })

  test('Sign out signs out and the header offers Sign in again', async () => {
    const fake = createFakeBackend({ user: { id: 'u-sam', email: 'sam@example.org', name: 'Sam' } })
    const { router } = renderApp('/account', fake)
    const header = await screen.findByRole('banner')
    await userEvent.click(await within(header).findByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(fake.auth.signOut).toHaveBeenCalledOnce()
  })

  test('a build with no backend shows no account controls', () => {
    renderApp('/', null)
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument()
  })
})
