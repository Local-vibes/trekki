import { DEFAULT_STATE } from './defaultState'

const LISTS_KEY = 'trekki_lists'
const ACTIVE_LIST_KEY = 'trekki_active_list'

function readLocalState() {
  try {
    const savedLists = localStorage.getItem(LISTS_KEY)
    if (savedLists) {
      const lists = JSON.parse(savedLists)
      if (Array.isArray(lists) && lists.length > 0) {
        const activeListId = localStorage.getItem(ACTIVE_LIST_KEY) || lists[0].id
        return { lists, activeListId }
      }
    }

    // Migration from legacy single-list storage
    const oldTodos = localStorage.getItem('todos')
    if (oldTodos) {
      const items = JSON.parse(oldTodos)
      if (Array.isArray(items)) {
        return {
          lists: [{
            id: 'default',
            name: 'General',
            items,
            createdAt: new Date().toISOString()
          }],
          activeListId: 'default'
        }
      }
    }
  } catch (err) {
    console.error('Failed to read local state:', err)
  }
  return structuredClone(DEFAULT_STATE)
}

export const localStorageAdapter = {
  mode: 'local',
  authRequired: false,

  async bootstrap() {
    const state = readLocalState()
    return {
      authRequired: false,
      authEnabled: false,
      user: null,
      state,
    }
  },

  async saveState({ lists, activeListId }) {
    localStorage.setItem(LISTS_KEY, JSON.stringify(lists))
    localStorage.setItem(ACTIVE_LIST_KEY, activeListId)
  },

  async logout() {
    // No-op in local mode
  },
}
