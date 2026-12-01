import React, { useState, useEffect, useRef } from 'react'
import { Plus, Trash2, Check, X, Pencil, ChevronDown, FolderInput, MoreHorizontal, Settings2, Copy } from 'lucide-react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { SortableItem } from './SortableItem';
import { HelpModal } from './HelpModal';
import { storage, DEFAULT_LISTS } from './storage';

function App() {
  const [lists, setLists] = useState(DEFAULT_LISTS)
  const [activeListId, setActiveListId] = useState('default')
  const [isLoaded, setIsLoaded] = useState(false)
  const [user, setUser] = useState(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [authEnabled, setAuthEnabled] = useState(true)

  const [isListMenuOpen, setIsListMenuOpen] = useState(false)
  const [movingItemId, setMovingItemId] = useState(null)

  const activeList = lists.find(l => l.id === activeListId) || lists[0]
  const todos = activeList.items

  const [inputValue, setInputValue] = useState('')

  // Edit state
  const [editingId, setEditingId] = useState(null)
  const [editText, setEditText] = useState('')
  const editInputRef = useRef(null)
  const mainInputRef = useRef(null)

  // Hotkeys state
  const [hoveredId, setHoveredId] = useState(null)
  const [hoveredListId, setHoveredListId] = useState(null)
  const [showHelp, setShowHelp] = useState(false)
  const [showExportModal, setShowExportModal] = useState(false)
  const [showUserModal, setShowUserModal] = useState(false)
  const [exportMarkdown, setExportMarkdown] = useState('')
  const [copiedToClipboard, setCopiedToClipboard] = useState(false)

  // List edit state
  const [editingListId, setEditingListId] = useState(null)
  const [editListName, setEditListName] = useState('')
  const [openListMenuId, setOpenListMenuId] = useState(null)
  const listEditInputRef = useRef(null)

  // History state
  const [past, setPast] = useState([])
  const [future, setFuture] = useState([])

  const pushToHistory = (newListsOrTodos) => {
    setPast(p => [...p, lists])
    setFuture([])

    // Check if we passed a todo array (simple update to active list)
    if (Array.isArray(newListsOrTodos) && (newListsOrTodos.length === 0 || 'text' in newListsOrTodos[0])) {
      const newLists = lists.map(l =>
        l.id === activeListId ? { ...l, items: newListsOrTodos } : l
      )
      setLists(newLists)
    } else {
      // Must be the whole lists array
      setLists(newListsOrTodos)
    }
  }

  const undo = () => {
    if (past.length === 0) return
    const previous = past[past.length - 1]
    const newPast = past.slice(0, past.length - 1)
    setPast(newPast)
    setFuture([lists, ...future])
    setLists(previous)
  }

  const redo = () => {
    if (future.length === 0) return
    const next = future[0]
    const newFuture = future.slice(1)
    setPast([...past, lists])
    setFuture(newFuture)
    setLists(next)
  }

  // List management
  const addList = () => {
    const newList = {
      id: crypto.randomUUID(),
      name: 'New List',
      items: [],
      createdAt: new Date().toISOString()
    }
    pushToHistory([...lists, newList])
    setActiveListId(newList.id)
    setIsListMenuOpen(false)
  }

  const deleteList = (id) => {
    if (lists.length <= 1) return
    const newLists = lists.filter(l => l.id !== id)
    if (activeListId === id) {
      setActiveListId(newLists[0].id)
    }
    pushToHistory(newLists)
  }

  const startEditingList = (list) => {
    setEditingListId(list.id)
    setEditListName(list.name)
    setOpenListMenuId(null)
  }

  const cancelEditList = () => {
    setEditingListId(null)
    setEditListName('')
  }

  const saveEditList = (id) => {
    if (!editListName.trim()) {
      cancelEditList()
      return
    }
    const newLists = lists.map(l => l.id === id ? { ...l, name: editListName.trim() } : l)
    pushToHistory(newLists)
    setEditingListId(null)
    setEditListName('')
  }

  const handleListEditKeyDown = (e, id) => {
    if (e.key === 'Enter') {
      saveEditList(id)
    } else if (e.key === 'Escape') {
      cancelEditList()
    }
  }

  const renameList = (id, newName) => {
    if (!newName.trim()) return
    const newLists = lists.map(l => l.id === id ? { ...l, name: newName.trim() } : l)
    setLists(newLists)
  }

  const moveTodo = (todoId, targetListId) => {
    const todoToMove = todos.find(t => t.id === todoId)
    if (!todoToMove) return

    const newLists = lists.map(l => {
      if (l.id === activeListId) {
        return { ...l, items: l.items.filter(t => t.id !== todoId) }
      }
      if (l.id === targetListId) {
        return { ...l, items: [todoToMove, ...l.items] }
      }
      return l
    })

    pushToHistory(newLists)
    setMovingItemId(null)
  }

  const buildMarkdownForActiveList = () => {
    const lines = [`# ${activeList.name}`, '']
    activeList.items.forEach((item) => {
      lines.push(item.completed ? `- [x] ${item.text}` : `- [ ] ${item.text}`)
    })
    return lines.join('\n')
  }

  const openExportModal = () => {
    setExportMarkdown(buildMarkdownForActiveList())
    setShowExportModal(true)
    setCopiedToClipboard(false)
  }

  const copyExportToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(exportMarkdown)
      setCopiedToClipboard(true)
      setTimeout(() => setCopiedToClipboard(false), 2000)
    } catch (_) {}
  }

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignore if user is typing in an input
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0
      const isCmdOrCtrl = isMac ? e.metaKey : e.ctrlKey

      // Undo/Redo shortcuts
      if (isCmdOrCtrl) {
        if (e.key.toLowerCase() === 'z') {
          if (e.shiftKey) {
            e.preventDefault()
            redo()
          } else {
            e.preventDefault()
            undo()
          }
          return
        }
      }

      switch (e.key.toLowerCase()) {
        case 'u':
          e.preventDefault()
          undo()
          break
        case 'r':
          e.preventDefault()
          redo()
          break
        case 'a':
          e.preventDefault()
          if (mainInputRef.current) {
            mainInputRef.current.focus()
          }
          break
        case 'e':
          if (isListMenuOpen && hoveredListId && !editingListId) {
            e.preventDefault()
            const listToEdit = lists.find(l => l.id === hoveredListId)
            if (listToEdit) startEditingList(listToEdit)
          } else if (hoveredId && !editingId) {
            e.preventDefault()
            const todoToEdit = todos.find(t => t.id === hoveredId)
            if (todoToEdit) startEditing(todoToEdit)
          }
          break
        case 'd':
          if (isListMenuOpen && hoveredListId) {
            e.preventDefault()
            const listToDelete = lists.find(l => l.id === hoveredListId)
            if (listToDelete && confirm(`Delete list "${listToDelete.name}" and all its tasks?`)) {
              deleteList(hoveredListId)
            }
          } else if (hoveredId) {
            e.preventDefault()
            deleteTodo(hoveredId)
          }
          break
        case 'c':
          if (hoveredId && !editingId) {
            e.preventDefault()
            toggleTodo(hoveredId)
          }
          break
        case 'p':
          e.preventDefault()
          openExportModal()
          break
        case 'h':
        case '?':
          e.preventDefault()
          setShowHelp(true)
          break
        case 'escape':
          if (showExportModal) {
            e.preventDefault()
            setShowExportModal(false)
          }
          if (showHelp) {
            e.preventDefault()
            setShowHelp(false)
          }
          if (showUserModal) {
            e.preventDefault()
            setShowUserModal(false)
          }
          if (isListMenuOpen) {
            if (openListMenuId) {
              setOpenListMenuId(null)
            } else if (editingListId) {
              cancelEditList()
            } else {
              e.preventDefault()
              setIsListMenuOpen(false)
            }
          }
          if (movingItemId) {
            e.preventDefault()
            setMovingItemId(null)
          }
          break;
        case 'arrowup':
        case 'arrowdown': {
          if (isListMenuOpen) {
            e.preventDefault()
            const currentIndex = hoveredListId ? lists.findIndex(l => l.id === hoveredListId) : -1
            const isUp = e.key.toLowerCase() === 'arrowup'
            let nextIndex
            if (currentIndex === -1) {
              nextIndex = isUp ? lists.length - 1 : 0
            } else {
              if (isUp) {
                nextIndex = currentIndex <= 0 ? lists.length - 1 : currentIndex - 1
              } else {
                nextIndex = currentIndex >= lists.length - 1 ? 0 : currentIndex + 1
              }
            }
            setHoveredListId(lists[nextIndex].id)
            return
          }
          if (todos.length === 0) return
          e.preventDefault()

          const currentIndex = hoveredId ? todos.findIndex(t => t.id === hoveredId) : -1
          const isUp = e.key.toLowerCase() === 'arrowup'
          const isReorder = (e.ctrlKey || e.metaKey) && e.shiftKey
          if (isReorder) {
            if (currentIndex === -1) return
            if (isUp && currentIndex === 0) return
            if (!isUp && currentIndex === todos.length - 1) return

            const nextIndex = isUp ? currentIndex - 1 : currentIndex + 1
            const newTodos = [...todos]
            const [movedItem] = newTodos.splice(currentIndex, 1)
            newTodos.splice(nextIndex, 0, movedItem)
            pushToHistory(newTodos)
          } else {
            // Navigation with looping
            let nextIndex
            if (currentIndex === -1) {
              nextIndex = isUp ? todos.length - 1 : 0
            } else {
              if (isUp) {
                nextIndex = currentIndex <= 0 ? todos.length - 1 : currentIndex - 1
              } else {
                nextIndex = currentIndex >= todos.length - 1 ? 0 : currentIndex + 1
              }
            }
            setHoveredId(todos[nextIndex].id)
          }
          break
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [hoveredId, hoveredListId, editingId, editingListId, openListMenuId, lists, todos, showHelp, showExportModal, showUserModal, past, future, isListMenuOpen, movingItemId])

  // Click away listener for menus
  useEffect(() => {
    const handleClickAway = (e) => {
      // Close list menu if click is outside switcher and dropdown
      if (isListMenuOpen && !e.target.closest('.dropdown-menu') && !e.target.closest('.breadcrumb-list')) {
        setIsListMenuOpen(false)
        setOpenListMenuId(null)
        setEditingListId(null)
      }

      // Close list action menu if click is outside
      if (openListMenuId && !e.target.closest('.item-action-menu') && !e.target.closest('.btn-more-list')) {
        setOpenListMenuId(null)
      }

      // Close item action menu if click is outside the "More" button and the menu itself
      if (movingItemId && !e.target.closest('.item-action-menu') && !e.target.closest('.btn-move')) {
        setMovingItemId(null)
      }
    }

    window.addEventListener('mousedown', handleClickAway)
    return () => window.removeEventListener('mousedown', handleClickAway)
  }, [isListMenuOpen, movingItemId, openListMenuId])

  useEffect(() => {
    let cancelled = false
    async function bootstrap() {
      try {
        const result = await storage.bootstrap()
        if (cancelled) return
        setAuthEnabled(result.authEnabled)
        setUser(result.user)
        if (result.state && Array.isArray(result.state.lists) && result.state.lists.length > 0) {
          setLists(result.state.lists)
          setActiveListId(typeof result.state.activeListId === 'string' ? result.state.activeListId : result.state.lists[0].id)
        }
        setIsLoaded(Boolean(result.state))
      } catch (err) {
        console.error('Failed to bootstrap app:', err)
        if (!cancelled) {
          setUser(null)
          setIsLoaded(false)
        }
      } finally {
        if (!cancelled) setAuthChecked(true)
      }
    }
    bootstrap()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!isLoaded) return
    if (storage.authRequired && !user) return
    const persist = async () => {
      try {
        await storage.saveState({ lists, activeListId })
      } catch (err) {
        console.error('Failed to save state:', err)
      }
    }
    persist()
  }, [lists, activeListId, isLoaded, user])

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus()
    }
  }, [editingId])

  useEffect(() => {
    if (editingListId && listEditInputRef.current) {
      listEditInputRef.current.focus()
    }
  }, [editingListId])

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      const oldIndex = todos.findIndex((item) => item.id === active.id);
      const newIndex = todos.findIndex((item) => item.id === over.id);
      pushToHistory(arrayMove(todos, oldIndex, newIndex));
    }
  };

  const addTodo = (e) => {
    e.preventDefault()
    if (!inputValue.trim()) return

    const newTodo = {
      id: crypto.randomUUID(),
      text: inputValue.trim(),
      completed: false,
      createdAt: new Date().toISOString()
    }

    pushToHistory([newTodo, ...todos])
    setInputValue('')
  }

  const toggleTodo = (id) => {
    if (editingId === id) return // Prevent toggling while editing
    pushToHistory(todos.map(todo =>
      todo.id === id ? { ...todo, completed: !todo.completed } : todo
    ))
  }

  const deleteTodo = (id) => {
    pushToHistory(todos.filter(todo => todo.id !== id))
  }

  // Edit handlers
  const startEditing = (todo) => {
    setEditingId(todo.id)
    setEditText(todo.text)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditText('')
  }

  const saveEdit = (id) => {
    if (!editText.trim()) return

    pushToHistory(todos.map(todo =>
      todo.id === id ? { ...todo, text: editText.trim() } : todo
    ))
    setEditingId(null)
    setEditText('')
  }

  const handleEditKeyDown = (e, id) => {
    if (e.key === 'Enter') {
      saveEdit(id)
    } else if (e.key === 'Escape') {
      cancelEdit()
    }
  }

  const handleLogout = async () => {
    try {
      await storage.logout()
    } finally {
      setShowUserModal(false)
      setUser(null)
      setIsLoaded(false)
      setLists(DEFAULT_LISTS)
      setActiveListId('default')
      setPast([])
      setFuture([])
    }
  }

  if (!authChecked) {
    return (
      <div className="glass-card">
        <h1 className="app-title"><span className="breadcrumb-main">Trekki</span></h1>
        <p className="app-subtitle">Loading...</p>
      </div>
    )
  }

  if (storage.authRequired && !user) {
    return (
      <div className="glass-card">
        <h1 className="app-title"><span className="breadcrumb-main">Trekki</span></h1>
        <p className="app-subtitle">Sign in to access your tasks</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
          {authEnabled ? (
            <a href="/auth/google" className="btn-google">
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
              </svg>
              <span>Sign in with Google</span>
            </a>
          ) : (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Google auth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET on the server.
            </p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="glass-card">
      {storage.authRequired && user && (
        <button
          type="button"
          className="user-corner-btn"
          onClick={() => setShowUserModal(true)}
          title={user.name || user.email}
        >
          {user.name || user.email}
        </button>
      )}
      <div className="header-container">
        <h1 className="app-title">
          <span className="breadcrumb-main">Trekki</span>
          <span className="breadcrumb-separator">/</span>
          <div
            className="breadcrumb-list"
            onClick={() => setIsListMenuOpen(!isListMenuOpen)}
          >
            {activeList.name}
            <ChevronDown size={18} />
          </div>
        </h1>
        {isListMenuOpen && (
          <div className="dropdown-menu">
            {lists.map(list => (
              <div
                key={list.id}
                className={`dropdown-item ${list.id === activeListId ? 'active' : ''} ${hoveredListId === list.id ? 'keyboard-selected' : ''} ${openListMenuId === list.id ? 'menu-open' : ''} ${editingListId === list.id ? 'editing' : ''}`}
                onClick={() => {
                  if (editingListId !== list.id) {
                    setActiveListId(list.id)
                    setIsListMenuOpen(false)
                  }
                }}
                onMouseEnter={() => setHoveredListId(list.id)}
                onMouseLeave={() => setHoveredListId(null)}
              >
                {editingListId === list.id ? (
                  <div className="list-edit-container">
                    <input
                      ref={listEditInputRef}
                      type="text"
                      className="list-edit-input"
                      value={editListName}
                      onChange={(e) => setEditListName(e.target.value)}
                      onKeyDown={(e) => handleListEditKeyDown(e, list.id)}
                      onBlur={() => saveEditList(list.id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>
                ) : (
                  <>
                    <span className="list-item-name">{list.name}</span>
                    <div className={`list-item-actions ${openListMenuId === list.id ? 'menu-open' : ''}`}>
                      <div className="btn-more-list">
                        <button
                          className="btn-action"
                          onClick={(e) => {
                            e.stopPropagation()
                            setOpenListMenuId(openListMenuId === list.id ? null : list.id)
                          }}
                          title="More actions"
                        >
                          <MoreHorizontal size={14} />
                        </button>

                        {openListMenuId === list.id && (
                          <div className="item-action-menu">
                            <div
                              className="action-menu-item"
                              onClick={(e) => {
                                e.stopPropagation()
                                startEditingList(list)
                              }}
                            >
                              <Pencil size={14} />
                              <span>Rename</span>
                              <kbd className="menu-kbd">e</kbd>
                            </div>
                            {lists.length > 1 && (
                              <div
                                className="action-menu-item danger"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  if (confirm(`Delete list "${list.name}" and all its tasks?`)) deleteList(list.id)
                                }}
                              >
                                <Trash2 size={14} />
                                <span>Delete</span>
                                <kbd className="menu-kbd">d</kbd>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            ))}
            <div className="dropdown-divider"></div>
            <div className="dropdown-item btn-add-list" onClick={addList}>
              <Plus size={16} /> Add new list
            </div>
          </div>
        )}
      </div>
      <p className="app-subtitle">Press h or ? for help</p>

      <form onSubmit={addTodo} className="input-container">
        <input
          ref={mainInputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && e.target.blur()}
          placeholder="What needs to be done?"
          autoFocus={!editingId}
        />
        <button type="submit" className="btn-add">
          <Plus size={20} />
        </button>
      </form>

      <div className="todo-list">
        {todos.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.9rem', padding: '2rem 0' }}>
            No tasks yet. Start by adding one!
          </p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={todos}
              strategy={verticalListSortingStrategy}
            >
              {todos.map(todo => (
                <SortableItem key={todo.id} id={todo.id}>
                  <div
                    className={`todo-item ${editingId === todo.id ? 'editing' : ''} ${hoveredId === todo.id ? 'keyboard-selected' : ''} ${movingItemId === todo.id ? 'menu-open' : ''}`}
                    onMouseEnter={() => setHoveredId(todo.id)}
                    onMouseLeave={() => setHoveredId(null)}
                  >
                    <div
                      className={`todo-checkbox ${todo.completed ? 'completed' : ''} ${editingId === todo.id ? 'editing-placeholder' : ''}`}
                      onClick={() => editingId !== todo.id && toggleTodo(todo.id)}
                    >
                      {todo.completed && <Check size={14} color="white" />}
                    </div>

                    {editingId === todo.id ? (
                      <div className="edit-container">
                        <input
                          ref={editInputRef}
                          type="text"
                          className="edit-input"
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          onKeyDown={(e) => handleEditKeyDown(e, todo.id)}
                          onBlur={() => saveEdit(todo.id)}
                        />
                        <div className="edit-actions">
                          <button
                            className="btn-action btn-save"
                            onMouseDown={(e) => e.preventDefault()} // Prevent blur before click
                            onClick={() => saveEdit(todo.id)}
                          >
                            <Check size={16} />
                          </button>
                          <button
                            className="btn-action btn-cancel"
                            onMouseDown={(e) => e.preventDefault()} // Prevent blur before click
                            onClick={cancelEdit}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <span className={`todo-text ${todo.completed ? 'completed' : ''}`}>
                          {todo.text}
                        </span>
                        <div className={`item-actions ${movingItemId === todo.id ? 'menu-open' : ''}`}>
                          <div className="btn-move">
                            <button
                              className="btn-action"
                              onClick={() => setMovingItemId(movingItemId === todo.id ? null : todo.id)}
                              title="More actions"
                            >
                              <MoreHorizontal size={16} />
                            </button>


                          </div>
                        </div>
                      </>
                    )}
                  </div>
                  {movingItemId === todo.id && (
                    <div className="item-action-menu">
                      <div
                        className="action-menu-item"
                        onClick={() => {
                          startEditing(todo)
                          setMovingItemId(null)
                        }}
                      >
                        <Pencil size={14} />
                        <span>Edit</span>
                        <kbd className="menu-kbd">e</kbd>
                      </div>
                      <div className="action-menu-divider"></div>
                      <div className="action-menu-title">Move to List</div>
                      {lists.filter(l => l.id !== activeListId).length === 0 ? (
                        <div className="action-menu-item" style={{ opacity: 0.5, cursor: 'default' }}>
                          No other lists
                        </div>
                      ) : (
                        lists.filter(l => l.id !== activeListId).map(list => (
                          <div
                            key={list.id}
                            className="action-menu-item"
                            onClick={() => moveTodo(todo.id, list.id)}
                          >
                            <FolderInput size={14} />
                            <span>{list.name}</span>
                          </div>
                        ))
                      )}
                      <div
                        className="action-menu-item danger"
                        onClick={() => deleteTodo(todo.id)}
                      >
                        <Trash2 size={14} />
                        <span>Delete</span>
                        <kbd className="menu-kbd">d</kbd>
                      </div>
                    </div>
                  )}
                </SortableItem>
              ))}
            </SortableContext>
          </DndContext>
        )
        }
      </div >
      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
      {showExportModal && (
        <div className="modal-overlay" onClick={() => setShowExportModal(false)}>
          <div className="modal-content export-modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Export to Markdown</h2>
              <button className="btn-close-modal" onClick={() => setShowExportModal(false)}>
                <X size={20} />
              </button>
            </div>
            <pre className="export-markdown-preview">{exportMarkdown}</pre>
            <button type="button" className="btn-copy-export" onClick={copyExportToClipboard}>
              <Copy size={18} />
              {copiedToClipboard ? 'Copied!' : 'Copy'}
            </button>
          </div>
        </div>
      )}
      {showUserModal && user && (
        <div className="modal-overlay" onClick={() => setShowUserModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h2>Account</h2>
              <button className="btn-close-modal" onClick={() => setShowUserModal(false)}>
                <X size={20} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {user.avatar && (
                <img src={user.avatar} alt="" width="56" height="56" style={{ borderRadius: '50%', objectFit: 'cover' }} referrerPolicy="no-referrer" />
              )}
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Name</div>
                <div style={{ fontSize: '1rem' }}>{user.name || '—'}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Email</div>
                <div style={{ fontSize: '1rem' }}>{user.email || '—'}</div>
              </div>
              <button type="button" className="btn-add" style={{ width: '100%', marginTop: '0.5rem' }} onClick={handleLogout}>
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div >
  )
}

export default App
