import { describe, expect, it } from 'vitest'
import { BackendNotConfigured, createBackend, isBackendConfigured } from './backend'

describe('createBackend', () => {
  it('throws BackendNotConfigured when the build has no backend URL', () => {
    expect(isBackendConfigured({ url: '', publishableKey: '' })).toBe(false)
    expect(() => createBackend({ url: '', publishableKey: '' })).toThrow(BackendNotConfigured)
  })

  it('creates a client with auth and data access when configured', () => {
    const config = { url: 'http://localhost:3001', publishableKey: 'hpk_v1.local' }
    expect(isBackendConfigured(config)).toBe(true)
    const client = createBackend(config)
    expect(typeof client.auth.getSession).toBe('function')
    expect(typeof client.from).toBe('function')
  })
})
