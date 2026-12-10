import { expect, test } from 'vitest'

// S0.12: deliberately failing test to prove a failing check blocks the deploy. Reverted next commit.
test('deliberate failure', () => {
  expect(true).toBe(false)
})
