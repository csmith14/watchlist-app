import { createContext, useContext } from 'react'

export type AuthStatus = 'checking' | 'signedOut' | 'signedIn' | 'unavailable'

export interface AuthUser {
  id: string
  email: string
  name: string
}

export interface Profile {
  id: string
  display_name: string
  avatar_url: string | null
  country: string | null
}

/** `missing`: the profile couldn't be created or read yet; the next load retries. */
export type ProfileStatus = 'none' | 'loading' | 'ready' | 'missing'

export type AuthResult = { ok: true } | { ok: false; code?: string; message: string }

export interface AuthContextValue {
  status: AuthStatus
  user: AuthUser | null
  profile: Profile | null
  profileStatus: ProfileStatus
  signUp(input: { name: string; email: string; password: string }): Promise<AuthResult>
  signIn(input: { email: string; password: string }): Promise<AuthResult>
  signOut(): Promise<AuthResult>
  requestPasswordReset(email: string): Promise<AuthResult>
  resetPassword(input: { token: string; newPassword: string }): Promise<AuthResult>
  resendVerification(email: string): Promise<AuthResult>
  refresh(): Promise<void>
  ensureProfile(): Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}

/** The name the app shows: the profile's display name, else the account name, else the email. */
export function displayName(user: AuthUser | null, profile: Profile | null): string {
  return profile?.display_name || user?.name || user?.email || ''
}
