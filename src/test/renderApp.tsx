import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AuthProvider } from '../auth/AuthProvider'
import { routes } from '../routes'
import { createFakeBackend, type FakeBackend } from './fakeBackend'

/** Renders the whole app at `path` with a fake backend (or `null` for a build without one). */
export function renderApp(path: string, fake: FakeBackend | null = createFakeBackend()) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const getBackend = () => fake?.client ?? null
  render(
    <AuthProvider getBackend={getBackend}>
      <RouterProvider router={router} />
    </AuthProvider>,
  )
  return { router, fake }
}
