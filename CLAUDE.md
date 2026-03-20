# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Frontend (run from project root)
```bash
npm run dev        # Start Vite dev server at http://localhost:5173
npm run build      # TypeScript compile + Vite production build → dist/
npm run lint       # ESLint on all TypeScript/TSX files
npm run preview    # Preview production build locally
```

### Backend (run from `server/`)
```bash
npm run dev        # Start Express server with tsx watch at port 3001
```

There are no automated tests configured in either package.

## Architecture

This is a two-part project: a React frontend (single-player) and an Express backend (multiplayer match server). They are independent — the frontend does **not** call the backend in development.

### Frontend (`src/`)
- **`App.tsx`** — monolithic main component: all game state via React `useState`, drag-and-drop event handlers, and all UI rendering
- **`core/types.ts`** — shared TypeScript types: `BlockId`, `GameState`, `Move`, `HistoryState`
- **`core/rules.ts`** — pure game logic: move validation, applying moves, win condition check
- **`core/history.ts`** — undo/redo state history management

The frontend win condition checks that the tower is in **Stack 3** at a specific position. The backend uses a location-agnostic check (any stack). These two implementations are intentionally different.

### Backend (`server/src/index.ts`)
Single-file Express server managing in-memory match state. REST API:
- `POST /api/match/new` — create match
- `GET /api/match/:id/state` — poll state
- `POST /api/match/:id/move` — submit move
- `POST /api/match/:id/undo` — undo move
- `GET /api/health`

Match state is stored in a plain in-memory `Map` — no database, no persistence across restarts.
