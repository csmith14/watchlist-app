import { Link, NavLink, Outlet } from 'react-router'
import { APP_NAME } from '../appName'
import { AccountControls } from './AccountControls'
import styles from './AppLayout.module.css'

export function AppLayout() {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link to="/" className={styles.brand}>
          {APP_NAME}
        </Link>
        <nav aria-label="Primary" className={styles.nav}>
          <NavLink to="/" end className={styles.navLink}>
            Home
          </NavLink>
          <NavLink to="/about" className={styles.navLink}>
            About
          </NavLink>
        </nav>
        <AccountControls />
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  )
}
