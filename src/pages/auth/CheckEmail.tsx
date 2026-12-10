import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../../auth/authContext'
import styles from './Form.module.css'

/** The backend sends at most one verification email per address per minute. */
export const RESEND_WAIT_SECONDS = 60

export function CheckEmail() {
  const auth = useAuth()
  const state = (useLocation().state ?? {}) as { email?: string; sent?: boolean }
  const email = state.email ?? ''
  const [wait, setWait] = useState(state.sent ? RESEND_WAIT_SECONDS : 0)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  async function resend() {
    setNotice('')
    const result = await auth.resendVerification(email)
    setNotice(result.ok ? `We've sent a new link to ${email}.` : result.message)
    if (result.ok) setWait(RESEND_WAIT_SECONDS)
  }

  return (
    <section>
      <h1>Check your email</h1>
      <p>
        {email ? (
          <>
            We've sent a verification link to <strong>{email}</strong>.
          </>
        ) : (
          <>We've sent you a verification link.</>
        )}{' '}
        Open it on the device you want to use Watchlist on.
      </p>
      <p className={styles.hint}>
        Installed the app on your phone's home screen? After verifying, open the app and sign in there.
      </p>
      {email && (
        <p>
          <button className={styles.button} type="button" onClick={resend} disabled={wait > 0}>
            {wait > 0 ? `Resend link (${wait}s)` : 'Resend link'}
          </button>
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <p>
        <Link to="/sign-in">Back to sign in</Link>
      </p>
    </section>
  )
}
