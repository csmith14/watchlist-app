import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, test } from 'vitest'
import { routes } from './routes'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

function expectShell() {
  expect(screen.getByRole('link', { name: 'Watchlist' })).toBeInTheDocument()
  const nav = screen.getByRole('navigation', { name: 'Primary' })
  expect(nav).toBeInTheDocument()
  expect(screen.getByRole('main')).toBeInTheDocument()
}

describe('app shell', () => {
  test('root URL shows the app name, navigation and Home content', () => {
    renderAt('/')
    expectShell()
    expect(screen.getByRole('heading', { level: 1, name: 'Your watch lists' })).toBeInTheDocument()
  })

  test('navigating to About keeps the layout and swaps the main content', async () => {
    const router = renderAt('/')
    await userEvent.click(screen.getByRole('link', { name: 'About' }))
    expect(router.state.location.pathname).toBe('/about')
    expectShell()
    expect(screen.getByRole('heading', { level: 1, name: 'About' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Your watch lists' })).not.toBeInTheDocument()
  })

  test('deep link to /about renders About inside the layout', () => {
    renderAt('/about')
    expectShell()
    expect(screen.getByRole('heading', { level: 1, name: 'About' })).toBeInTheDocument()
  })

  test('unknown URL shows not-found inside the layout with a link Home', async () => {
    const router = renderAt('/does-not-exist')
    expectShell()
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: 'Go to Home' }))
    expect(router.state.location.pathname).toBe('/')
  })
})
