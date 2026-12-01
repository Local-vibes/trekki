import { DEFAULT_STATE } from './defaultState'

export const serverStorageAdapter = {
  mode: 'server',
  authRequired: true,

  async bootstrap() {
    const meRes = await fetch('/auth/me', { credentials: 'include' })
    if (meRes.ok) {
      const user = await meRes.json()
      const stateRes = await fetch('/api/state', { credentials: 'include' })
      if (!stateRes.ok) throw new Error('Failed to load state')
      const data = await stateRes.json()
      return {
        authRequired: true,
        authEnabled: true,
        user,
        state: data && Array.isArray(data.lists) && data.lists.length > 0
          ? { lists: data.lists, activeListId: typeof data.activeListId === 'string' ? data.activeListId : data.lists[0].id }
          : structuredClone(DEFAULT_STATE),
      }
    }

    const data = await meRes.json().catch(() => ({}))
    return {
      authRequired: true,
      authEnabled: data.authEnabled !== false,
      user: null,
      state: null,
    }
  },

  async saveState({ lists, activeListId }) {
    await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ lists, activeListId })
    })
  },

  async logout() {
    await fetch('/auth/logout', { method: 'POST', credentials: 'include' })
  },
}
