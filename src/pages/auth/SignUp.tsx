import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { useAuth } from '../../auth/authContext'
import { Checking } from '../../auth/Checking'
import { MIN_PASSWORD_LENGTH } from '../../auth/messages'
import styles from './Form.module.css'
import { Unavailable } from './Unavailable'

export function SignUp() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (auth.status === 'unavailable') return <Unavailable />
  if (auth.status === 'checking') return <Checking />
  if (auth.status === 'signedIn') return <Navigate to="/account" replace />

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!name.trim()) return setError('Enter a display name.')
    if (!email.trim().includes('@')) return setError('Enter your email address.')
    if (password.length < MIN_PASSWORD_LENGTH) {
      return setError(`Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`)
    }
    setBusy(true)
    const result = await auth.signUp({ name: name.trim(), email: email.trim(), password })
    setBusy(false)
    if (result.ok) {
      // Same answer for a new and an already-registered address: the backend doesn't say which.
      navigate('/check-email', { state: { email: email.trim(), sent: true } })
      return
    }
    setPassword('')
    setError(result.message)
  }

  return (
    <section>
      <h1>Create an account</h1>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <label className={styles.field}>
          Display name
          <input
            autoComplete="nickname"
            maxLength={50}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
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
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <span className={styles.hint}>At least {MIN_PASSWORD_LENGTH} characters.</span>
        </label>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <button className={styles.button} type="submit" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
        <p className={styles.links}>
          <Link to="/sign-in">I already have an account</Link>
        </p>
      </form>
    </section>
  )
}
