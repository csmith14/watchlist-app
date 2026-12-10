import { Link } from 'react-router'

export function NotFound() {
  return (
    <section>
      <h1>Page not found</h1>
      <p>We couldn't find that page.</p>
      <p>
        <Link to="/">Go to Home</Link>
      </p>
    </section>
  )
}
