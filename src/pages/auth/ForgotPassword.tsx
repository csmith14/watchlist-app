import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/authContext'
import styles from './Form.module.css'
import { Unavailable } from './Unavailable'

export function ForgotPassword() {
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (auth.status === 'unavailable') return <Unavailable />

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (!email.trim().includes('@')) return setError('Enter your email address.')
    setBusy(true)
    const result = await auth.requestPasswordReset(email.trim())
    setBusy(false)
    if (result.ok) setSentTo(email.trim())
    else setError(result.message)
  }

  if (sentTo) {
    return (
      <section>
        <h1>Check your email</h1>
        <p role="status">
          If <strong>{sentTo}</strong> has an account, we've sent it a link to set a new password.
        </p>
        <p>
          <Link to="/sign-in">Back to sign in</Link>
        </p>
      </section>
    )
  }

  return (
    <section>
      <h1>Reset your password</h1>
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
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <button className={styles.button} type="submit" disabled={busy}>
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
        <p className={styles.links}>
          <Link to="/sign-in">Back to sign in</Link>
        </p>
      </form>
    </section>
  )
}
