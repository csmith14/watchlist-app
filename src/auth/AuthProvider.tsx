import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { backend as defaultBackend, isBackendConfigured, type Backend } from '../backend'
import {
  AuthContext,
  type AuthContextValue,
  type AuthResult,
  type AuthStatus,
  type AuthUser,
  type Profile,
  type ProfileStatus,
} from './authContext'
import { authErrorMessage, type FailureLike } from './messages'

/** The parts of the backend client the provider uses: lets tests pass a fake. */
export type AuthBackend = Pick<Backend, 'auth' | 'from'>

interface Props {
  children: ReactNode
  /** Returns the client; defaults to the app's one. `null` means the build has no backend. */
  getBackend?: () => AuthBackend | null
}

const defaultGetBackend = () => (isBackendConfigured() ? defaultBackend() : null)

const fail = (error: FailureLike): AuthResult => ({
  ok: false,
  code: error.code,
  message: authErrorMessage(error),
})

const NO_BACKEND: AuthResult = {
  ok: false,
  code: 'BACKEND_NOT_CONFIGURED',
  message: "Sign-in isn't available in this build.",
}

function toUser(user: { id: string; email?: string; name?: string }): AuthUser {
  return { id: user.id, email: user.email ?? '', name: user.name ?? '' }
}

export function AuthProvider({ children, getBackend = defaultGetBackend }: Props) {
  const client = useMemo(() => getBackend(), [getBackend])
  const [status, setStatus] = useState<AuthStatus>(client ? 'checking' : 'unavailable')
  const [user, setUser] = useState<AuthUser | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>('none')
  // The user id whose profile was last ensured on this load, so it runs once per sign-in.
  const ensuredFor = useRef<string | null>(null)

  const refresh = useCallback(async () => {
    if (!client) return
    const { data, error } = await client.auth.getSession()
    const session = data?.session ?? null
    if (session) {
      setUser((current) => (current?.id === session.user.id ? current : toUser(session.user)))
      setStatus('signedIn')
    } else if (!error || error.status !== 0) {
      // Signed out (here or on another device). An unreachable backend keeps the current state.
      setUser(null)
      setProfile(null)
      setProfileStatus('none')
      ensuredFor.current = null
      setStatus('signedOut')
    } else {
      setStatus((current) => (current === 'checking' ? 'signedOut' : current))
    }
  }, [client])

  const loadProfile = useCallback(
    async (forUser: AuthUser) => {
      if (!client) return
      // Create it on first sign-in; on every later one this inserts nothing and changes nothing.
      const fallbackName = forUser.name.trim() || forUser.email.split('@')[0] || 'Me'
      const created = await client
        .from('profiles')
        .upsert(
          { id: forUser.id, display_name: fallbackName.slice(0, 50) },
          { onConflict: 'id', ignoreDuplicates: true },
        )
      const read = await client
        .from('profiles')
        .select('id, display_name, avatar_url, country')
        .eq('id', forUser.id)
        .maybeSingle()
      if (read.data) {
        setProfile(read.data as Profile)
        setProfileStatus('ready')
      } else {
        if (created.error || read.error) console.warn('Profile not ready', created.error ?? read.error)
        setProfile(null)
        setProfileStatus('missing')
      }
    },
    [client],
  )

  const ensureProfile = useCallback(async () => {
    if (!user) return
    setProfileStatus('loading')
    await loadProfile(user)
  }, [user, loadProfile])

  // Restore the session on load, and re-check when the app comes back to the foreground
  // (catches a sign-out elsewhere; the SDK has no state-change event).
  useEffect(() => {
    if (!client) return
    // refresh() sets state only after awaiting the backend: this syncs with an external system.
    // oxlint-disable-next-line react/set-state-in-effect
    void refresh()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [client, refresh])

  useEffect(() => {
    if (status === 'signedIn' && user && ensuredFor.current !== user.id) {
      ensuredFor.current = user.id
      void loadProfile(user)
    }
  }, [status, user, loadProfile])

  const value = useMemo<AuthContextValue>(() => {
    const origin = window.location.origin
    // Where the emailed verification link lands. The local backend verifies without signing in,
    // so the sign-in page says "verified"; if a backend does sign the user in, it forwards on.
    const verifiedURL = `${origin}/sign-in?verified=1&next=${encodeURIComponent('/account')}`
    return {
      status,
      user,
      profile,
      profileStatus,
      refresh,
      ensureProfile,
      async signUp({ name, email, password }) {
        if (!client) return NO_BACKEND
        const { error } = await client.auth.signUp.email({
          name,
          email,
          password,
          callbackURL: verifiedURL,
        })
        return error ? fail(error) : { ok: true }
      },
      async signIn({ email, password }) {
        if (!client) return NO_BACKEND
        const { error } = await client.auth.signIn.email({ email, password })
        if (error) return fail(error)
        await refresh()
        return { ok: true }
      },
      async signOut() {
        if (!client) return NO_BACKEND
        const { error } = await client.auth.signOut()
        await refresh()
        return error && error.status === 0 ? fail(error) : { ok: true }
      },
      async requestPasswordReset(email) {
        if (!client) return NO_BACKEND
        const { error } = await client.auth.requestPasswordReset({
          email,
          redirectTo: `${origin}/reset-password`,
        })
        return error ? fail(error) : { ok: true }
      },
      async resetPassword({ token, newPassword }) {
        if (!client) return NO_BACKEND
        const { error } = await client.auth.resetPassword({ token, newPassword })
        return error ? fail(error) : { ok: true }
      },
      async resendVerification(email) {
        if (!client) return NO_BACKEND
        const { error } = await client.auth.resendVerificationEmail({
          email,
          callbackURL: verifiedURL,
        })
        return error ? fail(error) : { ok: true }
      },
    }
  }, [status, user, profile, profileStatus, refresh, ensureProfile, client])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
