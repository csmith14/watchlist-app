import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAuth } from '../../auth/authContext'
import { MIN_PASSWORD_LENGTH } from '../../auth/messages'
import styles from './Form.module.css'
import { Unavailable } from './Unavailable'

export function ResetPassword() {
  const auth = useAuth()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [badLink, setBadLink] = useState(!token)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  if (auth.status === 'unavailable') return <Unavailable />

  if (badLink) {
    return (
      <section>
        <h1>Link expired</h1>
        <p role="alert">This link has expired or was already used.</p>
        <p>
          <Link to="/forgot-password">Send a new reset email</Link>
        </p>
      </section>
    )
  }

  if (done) {
    return (
      <section>
        <h1>Password changed</h1>
        <p role="status">Your password has been changed. Sign in with your new password.</p>
        <p>
          <Link to="/sign-in">Sign in</Link>
        </p>
      </section>
    )
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (password.length < MIN_PASSWORD_LENGTH) {
      return setError(`Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`)
    }
    setBusy(true)
    const result = await auth.resetPassword({ token, newPassword: password })
    setBusy(false)
    setPassword('')
    if (result.ok) setDone(true)
    else if (result.code === 'INVALID_TOKEN') setBadLink(true)
    else setError(result.message)
  }

  return (
    <section>
      <h1>Set a new password</h1>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <label className={styles.field}>
          New password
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
          {busy ? 'Saving…' : 'Set password'}
        </button>
      </form>
    </section>
  )
}
