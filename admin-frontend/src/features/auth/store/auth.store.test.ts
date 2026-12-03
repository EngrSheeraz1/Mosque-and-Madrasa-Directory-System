import { beforeEach, describe, expect, it } from 'vitest'
import { useAuthStore } from './auth.store'
import { mockAdmin } from '../../../test/handlers'

describe('auth store', () => {
  beforeEach(() => {
    useAuthStore.getState().reset()
  })

  it('starts unauthenticated and unchecked', () => {
    const state = useAuthStore.getState()
    expect(state.admin).toBeNull()
    expect(state.isAuthenticated).toBe(false)
    expect(state.authChecked).toBe(false)
  })

  it('setAuthenticated stores the admin and marks the session checked', () => {
    useAuthStore.getState().setAuthenticated(mockAdmin)
    const state = useAuthStore.getState()
    expect(state.admin).toEqual(mockAdmin)
    expect(state.isAuthenticated).toBe(true)
    expect(state.authChecked).toBe(true)
  })

  it('setUnauthenticated marks checked but not authenticated', () => {
    useAuthStore.getState().setUnauthenticated()
    const state = useAuthStore.getState()
    expect(state.admin).toBeNull()
    expect(state.isAuthenticated).toBe(false)
    expect(state.authChecked).toBe(true)
  })

  it('logout clears the session but keeps authChecked true', () => {
    useAuthStore.getState().setAuthenticated(mockAdmin)
    useAuthStore.getState().logout()
    const state = useAuthStore.getState()
    expect(state.admin).toBeNull()
    expect(state.isAuthenticated).toBe(false)
    expect(state.authChecked).toBe(true)
  })

  // Test 19: the store holds ONLY auth flags — never server/domain state.
  it('contains no mosque/gallery/stats state', () => {
    useAuthStore.getState().setAuthenticated(mockAdmin)
    const state = useAuthStore.getState()

    const dataKeys = Object.entries(state)
      .filter(([, value]) => typeof value !== 'function')
      .map(([key]) => key)
      .sort()
    expect(dataKeys).toEqual(['admin', 'authChecked', 'isAuthenticated'])

    const forbidden = [
      'mosques',
      'mosque',
      'galleries',
      'gallery',
      'stats',
      'dashboard',
      'queryResults',
      'form',
    ]
    for (const key of forbidden) {
      expect(state).not.toHaveProperty(key)
    }
  })
})
