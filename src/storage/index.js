import { localStorageAdapter } from './local'
import { serverStorageAdapter } from './server'

const mode = import.meta.env.VITE_STORAGE_MODE === 'local' ? 'local' : 'server'

export const storage = mode === 'local' ? localStorageAdapter : serverStorageAdapter
export { DEFAULT_LISTS, DEFAULT_STATE } from './defaultState'
