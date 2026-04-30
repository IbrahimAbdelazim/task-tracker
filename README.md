# TaskTimer

A sleek desktop app that turns your Notion task database into a live time tracker. Start, pause, and stop a timer per task — TaskTimer adds the elapsed time straight back into your Notion `Time Spent (min)` field, never overwriting your existing value.

Built with Electron + React + TypeScript + Tailwind CSS. The Notion API key is stored on the local machine via `electron-store` and is only ever used in the main process — the renderer never touches it.

## Prerequisites

- Node.js 18 or newer
- npm 9+
- A Notion account with a database that has the following properties:
  - `Time Spent (min)` — number
  - `Status` — status or select with options: `🔲 To Do`, `⚡ In Progress`, `🚧 Blocked`, `✅ Done`
  - `Priority` — select with options: `🔴 High`, `🟡 Medium`, `🟢 Low`
  - `Category` — select
  - `Blocker` — rich text

## Set up your Notion integration

1. Open https://www.notion.so/my-integrations and create a new internal integration. Copy the integration secret (it starts with `secret_` or `ntn_`).
2. Open the Notion database you want to track. Click the `...` menu → **Connections** → **Add connections**, then pick the integration you just created. Without this step, the API will return "object not found" errors.
3. Copy the database ID from the URL: `notion.so/<workspace>/<DATABASE_ID>?v=...`. The default database ID baked into TaskTimer is `32c7ffe437ba47af9f9523dc39ef3553` — replace it on the Settings screen if you use a different database.

## Run in development

```bash
npm install
npm run dev
```

The first launch shows a Settings screen where you paste the API key, set the database ID, and run **Test Connection**. Once saved, the app jumps to the Dashboard and pulls your tasks.

## Build a distributable

```bash
npm run package          # builds for the current platform
npm run package:mac      # macOS .dmg (arm64 + x64)
npm run package:win      # Windows NSIS installer
npm run package:linux    # Linux AppImage
```

Output is written to `release/`.

## How time is written back

- The renderer ticks a `setInterval` every second while a timer is running.
- On **Stop**, elapsed seconds are converted to minutes (rounded to 2 decimals) and **added** to the existing `Time Spent (min)` value in Notion — your historical totals are preserved.
- Starting a timer auto-sets the task's `Status` to `⚡ In Progress`.
- Only one timer can run at a time. Starting a new task auto-stops and syncs the previous one.
- Quitting the app while a timer is running flushes the current session to Notion before exit.

## System tray

Closing the window minimizes to the system tray instead of quitting. The tray icon flips between idle/running states and the menu surfaces:

- Show / Hide window
- Currently tracking: `Task Name — 00:23:14`
- Stop current timer
- Quit

## Architecture

```
electron/
  main.ts        — BrowserWindow, IPC handlers, system tray, before-quit auto-stop
  preload.ts     — contextBridge surface exposed to the renderer
  notion.ts      — Notion SDK calls with single retry on rate-limit / 5xx
src/
  App.tsx
  screens/       — Dashboard, Settings
  components/    — TaskCard, TimerDisplay, SummaryBar, FilterBar, Toast, TitleBar
  hooks/         — useTimer, useNotion, useToast
  types/         — shared TypeScript types
```

`nodeIntegration` is off, `contextIsolation` is on. The renderer reaches the main process only through the typed surface defined in `electron/preload.ts`.
