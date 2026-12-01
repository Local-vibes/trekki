export const DEFAULT_LISTS = [{
  id: 'default',
  name: 'General',
  items: [],
  createdAt: new Date().toISOString()
}]

export const DEFAULT_STATE = {
  lists: DEFAULT_LISTS,
  activeListId: 'default'
}
