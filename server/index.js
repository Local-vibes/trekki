import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import session from 'express-session'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDb } from './db.js'
import { configureAuth, requireAuth } from './auth.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = process.env.PORT || 3001

const DEFAULT_STATE = {
  lists: [{
    id: 'default',
    name: 'General',
    items: [],
    createdAt: new Date().toISOString()
  }],
  activeListId: 'default'
}

const db = createDb()

const app = express()
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1)
}

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || true,
  credentials: true,
}))
app.use(express.json({ limit: '1mb' }))

const sessionMiddleware = session({
  secret: process.env.SESSION_SECRET || 'trekki-dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days
  },
})

configureAuth({ app, db, session: sessionMiddleware })

app.get('/api/state', requireAuth, (req, res) => {
  try {
    const state = db.getState(req.user.id) || DEFAULT_STATE
    res.json({
      lists: state.lists,
      activeListId: state.activeListId,
    })
  } catch (err) {
    console.error('GET /api/state failed', err)
    res.status(500).json({ error: 'Failed to read state' })
  }
})

app.put('/api/state', requireAuth, (req, res) => {
  try {
    const { lists, activeListId } = req.body || {}
    if (!Array.isArray(lists)) {
      return res.status(400).json({ error: 'lists must be an array' })
    }
    const state = db.saveState(req.user.id, {
      lists,
      activeListId: typeof activeListId === 'string' ? activeListId : 'default',
    })
    res.json({
      lists: state.lists,
      activeListId: state.activeListId,
    })
  } catch (err) {
    console.error('PUT /api/state failed', err)
    res.status(500).json({ error: 'Failed to save state' })
  }
})

const distDir = path.join(__dirname, '..', 'dist')
app.use(express.static(distDir))
app.get('/{*splat}', async (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/auth')) return next()
  try {
    await fs.access(path.join(distDir, 'index.html'))
    res.sendFile(path.join(distDir, 'index.html'))
  } catch {
    next()
  }
})

app.use((err, _req, res, _next) => {
  console.error('Unhandled server error:', err)
  res.status(500).json({ error: 'Internal server error' })
})

app.listen(PORT, () => {
  console.log(`Trekki server listening on http://localhost:${PORT}`)
})
