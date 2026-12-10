import { vi } from 'vitest'
import type { AuthBackend } from '../auth/AuthProvider'
import type { Profile } from '../auth/authContext'

interface FakeUser {
  id: string
  email: string
  name: string
}

type Failure = { code?: string; status?: number; message?: string }

/**
 * An in-memory stand-in for the parts of the Gen 3 client the app uses. Tests set `session`,
 * `profiles` and `failNext` to drive each case, and read the vi.fn() mocks to check calls.
 */
export function createFakeBackend(options: { user?: FakeUser; profiles?: Profile[] } = {}) {
  const state = {
    user: options.user ?? null,
    profiles: new Map((options.profiles ?? []).map((p) => [p.id, { ...p }])),
    /** The next auth call with this name fails with this error. */
    failNext: {} as Record<string, Failure>,
    /** Make every profiles call fail (e.g. backend briefly unavailable). */
    profilesDown: false,
  }

  const take = (name: string) => {
    const error = state.failNext[name]
    delete state.failNext[name]
    return error ? { message: 'fake', ...error } : null
  }

  const auth = {
    getSession: vi.fn(async () => {
      const error = take('getSession')
      if (error) return { data: { session: null }, error }
      return {
        data: { session: state.user ? { access_token: 't', user: { ...state.user } } : null },
        error: null,
      }
    }),
    signUp: {
      email: vi.fn(async (_params: { email: string; password: string; name?: string; callbackURL?: string }) => {
        const error = take('signUp')
        return { data: { user: null, session: null }, error }
      }),
    },
    signIn: {
      email: vi.fn(async ({ email }: { email: string; password: string }) => {
        const error = take('signIn')
        if (!error) state.user = { id: `user-${email}`, email, name: email.split('@')[0] }
        return { data: null, error }
      }),
    },
    signOut: vi.fn(async () => {
      state.user = null
      return { error: take('signOut') }
    }),
    requestPasswordReset: vi.fn(async (_params: { email: string; redirectTo?: string }) => ({
      data: null,
      error: take('requestPasswordReset'),
    })),
    resetPassword: vi.fn(async (_params: { token: string; newPassword: string }) => ({
      data: null,
      error: take('resetPassword'),
    })),
    resendVerificationEmail: vi.fn(async (_params: { email: string; callbackURL?: string }) => ({
      data: null,
      error: take('resendVerificationEmail'),
    })),
  }

  const upsert = vi.fn(async (row: { id: string; display_name: string }) => {
    if (state.profilesDown) return { data: null, error: { code: 'DB_UNAVAILABLE', message: 'down' } }
    if (!state.profiles.has(row.id)) {
      state.profiles.set(row.id, { avatar_url: null, country: null, ...row })
    }
    return { data: null, error: null }
  })

  const from = vi.fn((table: string) => {
    if (table !== 'profiles') throw new Error(`fake backend has no table ${table}`)
    return {
      upsert,
      select: () => ({
        eq: (_column: string, id: string) => ({
          maybeSingle: async () =>
            state.profilesDown
              ? { data: null, error: { code: 'DB_UNAVAILABLE', message: 'down' } }
              : { data: state.profiles.get(id) ?? null, error: null },
        }),
      }),
    }
  })

  const client = { auth, from } as unknown as AuthBackend
  return { client, state, auth, upsert, from }
}

export type FakeBackend = ReturnType<typeof createFakeBackend>
