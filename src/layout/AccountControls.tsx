import { Link, useNavigate } from 'react-router'
import { displayName, useAuth } from '../auth/authContext'
import styles from './AppLayout.module.css'

/** Header account area: Sign in when signed out; name, Account link and Sign out when signed in. */
export function AccountControls() {
  const auth = useAuth()
  const navigate = useNavigate()

  if (auth.status === 'unavailable') return null
  if (auth.status === 'checking') {
    return <span className={styles.accountChecking} aria-hidden="true" />
  }
  if (auth.status === 'signedOut') {
    return (
      <div className={styles.account}>
        <Link to="/sign-in" className={styles.navLink}>
          Sign in
        </Link>
      </div>
    )
  }

  async function signOut() {
    // Leave first: on a protected page, the guard would otherwise send us to sign in.
    navigate('/', { replace: true })
    await auth.signOut()
  }

  const name = displayName(auth.user, auth.profile)
  return (
    <div className={styles.account}>
      <Link to="/account" className={styles.accountName} aria-label={`Account (${name})`} title={name}>
        {name}
      </Link>
      <button type="button" className={styles.signOut} onClick={signOut}>
        Sign out
      </button>
    </div>
  )
}
