/**
 * The in-app path to return to after sign-in. Only a plain path on this origin is allowed
 * ("/account?x=1"); anything that could leave the app ("//host", "https://...", "javascript:",
 * "/\host") falls back to Home.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/'
  try {
    const url = new URL(next, 'http://app.invalid')
    if (url.origin !== 'http://app.invalid') return '/'
    return url.pathname + url.search + url.hash
  } catch {
    return '/'
  }
}
