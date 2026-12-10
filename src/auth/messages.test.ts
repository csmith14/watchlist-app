import { describe, expect, test } from 'vitest'
import { authErrorMessage } from './messages'

describe('authErrorMessage', () => {
  test.each([
    [{ status: 0 }, "Can't reach the server. Check your connection and try again."],
    [{ code: 'PASSWORD_TOO_SHORT', status: 400 }, 'Use a password of at least 8 characters.'],
    [{ code: 'INVALID_EMAIL_OR_PASSWORD', status: 401 }, 'Email or password is incorrect.'],
    [{ code: 'EMAIL_NOT_VERIFIED', status: 403 }, "Verify your email first. We've sent you a new link."],
    [{ code: 'INVALID_TOKEN', status: 400 }, 'This link has expired or was already used.'],
    [{ code: 'over_request_rate_limit', status: 429 }, 'Too many attempts. Wait a minute and try again.'],
    [{ status: 429 }, 'Too many attempts. Wait a minute and try again.'],
    [{ code: 'SOMETHING_NEW', status: 500 }, 'Something went wrong. Please try again.'],
  ])('%o → %s', (error, message) => {
    expect(authErrorMessage(error)).toBe(message)
  })
})
