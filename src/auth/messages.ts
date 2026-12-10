/** Something an auth or data call can fail with: the SDK's error shape, reduced to what we read. */
export interface FailureLike {
  code?: string
  status?: number
}

/** Plain sentences for auth failures. Match on `code`/`status`; `message` is only for logs. */
export function authErrorMessage(error: FailureLike): string {
  if (error.status === 0) return "Can't reach the server. Check your connection and try again."
  switch (error.code) {
    case 'PASSWORD_TOO_SHORT':
      return 'Use a password of at least 8 characters.'
    case 'INVALID_EMAIL_OR_PASSWORD':
      return 'Email or password is incorrect.'
    case 'EMAIL_NOT_VERIFIED':
      return "Verify your email first. We've sent you a new link."
    case 'INVALID_TOKEN':
      return 'This link has expired or was already used.'
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Too many attempts. Wait a minute and try again.'
  }
  if (error.status === 429) return 'Too many attempts. Wait a minute and try again.'
  return 'Something went wrong. Please try again.'
}

export const MIN_PASSWORD_LENGTH = 8
