# Database Maintenance

> Applies to **server mode** (`VITE_STORAGE_MODE=server`). Local mode stores data in browser `localStorage` and does not use SQLite.

Trekki uses a local [SQLite](https://sqlite.org/) database via [`better-sqlite3`](https://github.com/WiseLibs/better-sqlite3). The schema is created automatically on server startup (`server/db.js`).

## Location

- Default: `server/data.sqlite`
- Override: set `DATABASE_PATH` in `.env` (absolute or relative to the working directory).

SQLite WAL mode is enabled, so you may also see companion files next to the database:

- `server/data.sqlite-wal`
- `server/data.sqlite-shm`

These are normal. Include them in file-system backups, or use a SQLite backup command to produce a single consistent file.

## Schema

| Table | Purpose |
|---|---|
| `users` | Authenticated users (Google profile id, email, name, avatar). |
| `user_state` | Per-user app state (`lists` JSON, `active_list_id`, `updated_at`), keyed by `user_id`. |

`user_state.lists` stores the full list/task payload as JSON for the authenticated user.

## Backup

Prefer a SQLite-aware backup while the server is running:

```bash
sqlite3 server/data.sqlite ".backup 'backup/trekki-$(date +%Y%m%d-%H%M%S).sqlite'"
```

If the server is stopped, copying the database file is sufficient. If WAL files exist, copy `data.sqlite`, `data.sqlite-wal`, and `data.sqlite-shm` together.

## Restore

1. Stop the server.
2. Replace `server/data.sqlite` (and remove stale `-wal`/`-shm` files if restoring a standalone backup).
3. Start the server.

```bash
# example
cp backup/trekki-20261201-120000.sqlite server/data.sqlite
rm -f server/data.sqlite-wal server/data.sqlite-shm
bun run server
```

## Inspect

Use the `sqlite3` CLI:

```bash
sqlite3 server/data.sqlite
```

Useful queries:

```sql
.tables
.schema users
.schema user_state

SELECT id, email, name, created_at FROM users;
SELECT user_id, active_list_id, updated_at, length(lists) AS lists_bytes FROM user_state;
```

To view a user's lists JSON (pretty-print outside SQLite or pipe through `jq`):

```bash
sqlite3 server/data.sqlite "SELECT lists FROM user_state WHERE user_id = 'USER_ID';" | jq .
```

## Reset / Clear Data

Stop the server before deleting database files.

- **Delete all data** (all users and tasks):
  ```bash
  rm -f server/data.sqlite server/data.sqlite-wal server/data.sqlite-shm
  ```
  The server will recreate an empty database on next startup.

- **Delete one user's state** (keep user account):
  ```sql
  DELETE FROM user_state WHERE user_id = 'USER_ID';
  ```

## Migrations

There is no separate migration framework yet. The app runs `CREATE TABLE IF NOT EXISTS` on startup. For schema changes:

1. Back up the database first.
2. Apply changes with explicit SQL (`ALTER TABLE`, create new table/copy data, etc.).
3. Test against a copy before running on production data.

For small deployments, a simple migration script in `server/` that runs versioned SQL is sufficient.
