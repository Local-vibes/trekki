# Trekki - Todo App

A sleek, modern Todo application built with **React** and **Bun**, featuring a premium glassmorphism design.

Try it now on github pages: https://local-vibes.github.io/trekki/

## Features

- Effortless, minimalistic task lists—no clutter, just your todos.
- Two storage modes:
  - **Local mode** (`VITE_STORAGE_MODE=local`): browser `localStorage`, no auth/backend required. Good for static hosting like GitHub Pages.
  - **Server mode** (`VITE_STORAGE_MODE=server`, default): Google sign-in and per-user task storage in SQLite.
- Prefer analog? Instantly print your tasks.
- Seamlessly export your tasks to Markdown.
- No AI-assistant bullshit inside the app.

## Getting Started

### Prerequisites

You need [Bun](https://bun.sh/) installed on your system.

### Installation

1. Clone the repository or download the files.
2. Install dependencies:
   ```bash
   bun install
   ```

### Local mode (static / GitHub Pages)

No backend or Google OAuth required. Data is stored in browser `localStorage`.

```bash
# development
VITE_STORAGE_MODE=local bun dev

# static build (e.g. GitHub Pages)
VITE_STORAGE_MODE=local bun run build --base ./
```

### Server mode (Google auth + SQLite)

1. Create a `.env` file and configure values:
   ```bash
   cp .env.example .env
   ```
2. Configure Google OAuth credentials in [Google Cloud Console](https://console.cloud.google.com/apis/credentials):
   - Create an OAuth 2.0 Client ID (Web application).
   - Add `http://localhost:3001/auth/google/callback` as an authorized redirect URI for local development.
   - Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `SESSION_SECRET` in `.env`.
3. Start backend and frontend:
   ```bash
   bun run server   # terminal 1, :3001
   bun dev          # terminal 2, :5173, proxies /api and /auth
   ```

### Production build (server mode)

```bash
bun run build
bun run start
```

`bun run start` serves the API and the built frontend from the same origin.

## How to use

### Lists

- Click the list name (e.g. "General") in the header to open the list switcher.
- Add a list: "Add new list" at the bottom of the dropdown.
- Switch list: click a list in the dropdown.
- Rename/delete: open the list dropdown, click the ⋮ (more) on a list → Rename or Delete (delete only when more than one list).

### Tasks

- Add: type in the input and press Enter or click the + button.
- Complete: click the checkbox.
- Reorder: drag and drop.
- Edit: click ⋮ on a task → Edit, or use keyboard (see shortcuts). Save with Enter, cancel with Esc.
- Delete / Move to list: ⋮ on a task → Delete or "Move to List" and pick a list.

### Export

- Export current list as Markdown: press `p` to open the export modal, then copy from the modal.

### Keyboard shortcuts

- Press **h** or **?** in the app to open the full shortcut list.
- Common: **a** = focus add-item input; **u** or **Ctrl+Z** = undo.

## Tech Stack

- **Framework**: [React](https://reactjs.org/)
- **Build Tool**: [Vite](https://vitejs.dev/)
- **Runtime**: [Bun](https://bun.sh/) / [Node.js](https://nodejs.org/)
- **Styling**: Vanilla CSS (Custom Design System)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Server mode**: [Express](https://expressjs.com/), [Passport](https://www.passportjs.org/) (Google OAuth), [SQLite](https://sqlite.org/) via [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)

## File Structure

- `src/App.jsx`: Main application logic and UI state.
- `src/storage/index.js`: Selects storage adapter from `VITE_STORAGE_MODE`.
- `src/storage/local.js`: Browser `localStorage` adapter (local mode).
- `src/storage/server.js`: API/auth adapter (server mode).
- `src/index.css`: Custom design system and glassmorphism styles.
- `src/main.jsx`: Application entry point.
- `server/index.js`: Express backend API, auth, and static file server.
- `server/auth.js`: Google OAuth / Passport configuration.
- `server/db.js`: SQLite database setup and per-user state persistence.
- `server/data.sqlite`: SQLite database (created at runtime, gitignored).

## Documentation

- [Database maintenance](docs/db-maintenance.md) — backup, restore, inspection, reset, and schema notes.
