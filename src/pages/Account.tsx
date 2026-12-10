import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'
import { displayName, useAuth } from '../auth/authContext'
import styles from './auth/Form.module.css'

export function Account() {
  const auth = useAuth()
  const navigate = useNavigate()
  const { profileStatus, ensureProfile } = auth

  // Opening the Account page retries, once, a profile that couldn't be created at sign-in.
  const retried = useRef(false)
  useEffect(() => {
    if (profileStatus === 'missing' && !retried.current) {
      retried.current = true
      void ensureProfile()
    }
  }, [profileStatus, ensureProfile])

  async function signOut() {
    // Leave first: on a protected page, the guard would otherwise send us to sign in.
    navigate('/', { replace: true })
    await auth.signOut()
  }

  return (
    <section>
      <h1>Account</h1>
      <dl>
        <dt>Display name</dt>
        <dd>
          {profileStatus === 'ready'
            ? displayName(auth.user, auth.profile)
            : profileStatus === 'missing'
              ? 'Profile not set up yet'
              : 'Loading…'}
        </dd>
        <dt>Email</dt>
        <dd>{auth.user?.email}</dd>
      </dl>
      <button className={styles.button} type="button" onClick={signOut}>
        Sign out
      </button>
    </section>
  )
}
