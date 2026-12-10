import { describe, expect, test } from 'vitest'
import { safeNext } from './safeNext'

describe('safeNext', () => {
  test.each([
    ['/account', '/account'],
    ['/account?tab=1#top', '/account?tab=1#top'],
    [null, '/'],
    ['', '/'],
    ['account', '/'],
    ['//evil.example', '/'],
    ['/\\evil.example', '/'],
    ['https://evil.example', '/'],
    ['javascript:alert(1)', '/'],
  ])('%s → %s', (next, expected) => {
    expect(safeNext(next)).toBe(expected)
  })
})
