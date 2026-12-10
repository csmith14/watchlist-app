import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/authContext'
import { Checking } from '../../auth/Checking'
import { safeNext } from '../../auth/safeNext'
import styles from './Form.module.css'
import { Unavailable } from './Unavailable'

export function SignIn() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const justVerified = params.get('verified') === '1'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (auth.status === 'unavailable') return <Unavailable />
  if (auth.status === 'checking') return <Checking />
  if (auth.status === 'signedIn' && !busy) return <Navigate to={next} replace />

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const result = await auth.signIn({ email: email.trim(), password })
    setBusy(false)
    if (result.ok) {
      navigate(next, { replace: true })
      return
    }
    setPassword('')
    if (result.code === 'EMAIL_NOT_VERIFIED') {
      // The backend has just re-sent the verification link.
      navigate('/check-email', { state: { email: email.trim(), sent: true } })
      return
    }
    setError(result.message)
  }

  return (
    <section>
      <h1>Sign in</h1>
      {justVerified && <p role="status">Your email is verified. Sign in to continue.</p>}
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <label className={styles.field}>
          Email
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <button className={styles.button} type="submit" disabled={busy || !email || !password}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className={styles.links}>
          <Link to={`/sign-up${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`}>
            Create an account
          </Link>
          <Link to="/forgot-password">Forgot password?</Link>
        </p>
      </form>
    </section>
  )
}
