import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_DB_PATH = path.join(__dirname, 'data.sqlite')

export function createDb(dbPath = process.env.DATABASE_PATH || DEFAULT_DB_PATH) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      google_id TEXT NOT NULL UNIQUE,
      email TEXT,
      name TEXT,
      avatar TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_state (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      lists TEXT NOT NULL,
      active_list_id TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `)

  const upsertUser = db.prepare(`
    INSERT INTO users (id, google_id, email, name, avatar)
    VALUES (@id, @google_id, @email, @name, @avatar)
    ON CONFLICT(google_id) DO UPDATE SET
      email = excluded.email,
      name = excluded.name,
      avatar = excluded.avatar
    RETURNING *
  `)

  const getUserById = db.prepare('SELECT * FROM users WHERE id = ?')
  const getUserByGoogleId = db.prepare('SELECT * FROM users WHERE google_id = ?')

  const getState = db.prepare('SELECT lists, active_list_id, updated_at FROM user_state WHERE user_id = ?')
  const upsertState = db.prepare(`
    INSERT INTO user_state (user_id, lists, active_list_id, updated_at)
    VALUES (@user_id, @lists, @active_list_id, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      lists = excluded.lists,
      active_list_id = excluded.active_list_id,
      updated_at = datetime('now')
  `)

  return {
    db,
    findOrCreateGoogleUser(profile) {
      const googleId = profile.id
      const existing = getUserByGoogleId.get(googleId)
      if (existing) {
        // Update profile info
        upsertUser.run({
          id: existing.id,
          google_id: googleId,
          email: profile.emails?.[0]?.value ?? existing.email,
          name: profile.displayName ?? existing.name,
          avatar: profile.photos?.[0]?.value ?? existing.avatar,
        })
        return getUserById.get(existing.id)
      }
      const id = crypto.randomUUID()
      upsertUser.run({
        id,
        google_id: googleId,
        email: profile.emails?.[0]?.value ?? null,
        name: profile.displayName ?? null,
        avatar: profile.photos?.[0]?.value ?? null,
      })
      return getUserById.get(id)
    },
    getUserById(id) {
      return getUserById.get(id) || null
    },
    getState(userId) {
      const row = getState.get(userId)
      if (!row) return null
      return {
        lists: JSON.parse(row.lists),
        activeListId: row.active_list_id,
        updatedAt: row.updated_at,
      }
    },
    saveState(userId, { lists, activeListId }) {
      upsertState.run({
        user_id: userId,
        lists: JSON.stringify(lists),
        active_list_id: activeListId,
      })
      return this.getState(userId)
    },
  }
}
