import { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, shell } from 'electron'
import Store from 'electron-store'
import { randomUUID } from 'crypto'
import path from 'path'
import {
  configureNotion,
  getTasks,
  addTime,
  updateStatus,
  testConnection,
  resetNotionCache,
  type Task,
  type NotionStatus,
  type NotionPriority,
} from './notion'

const DEFAULT_DATABASE_ID = '32c7ffe437ba47af9f9523dc39ef3553'

interface LocalTask {
  id: string
  name: string
  status: NotionStatus
  priority: NotionPriority | null
  category: string | null
  blocker: string | null
  timeSpentMinutes: number
  createdAt: string
}

interface StoreSchema {
  apiKey: string | null
  databaseId: string | null
  filters: { status: string; priority: string; search: string } | null
  localTasks: LocalTask[]
  categories: string[]
}

const store = new Store<StoreSchema>({
  defaults: {
    apiKey: null,
    databaseId: DEFAULT_DATABASE_ID,
    filters: null,
    localTasks: [],
    categories: [],
  },
}) as unknown as {
  get<K extends keyof StoreSchema>(key: K): StoreSchema[K]
  set<K extends keyof StoreSchema>(key: K, value: StoreSchema[K]): void
}

function readCategories(): string[] {
  return store.get('categories') ?? []
}

function writeCategories(categories: string[]): void {
  store.set('categories', categories)
}

function ensureCategoryRegistered(name: string | null | undefined): void {
  if (!name) return
  const trimmed = name.trim()
  if (!trimmed) return
  const cats = readCategories()
  if (!cats.includes(trimmed)) {
    cats.push(trimmed)
    cats.sort((a, b) => a.localeCompare(b))
    writeCategories(cats)
  }
}

function readLocalTasks(): LocalTask[] {
  return store.get('localTasks') ?? []
}

function writeLocalTasks(tasks: LocalTask[]): void {
  store.set('localTasks', tasks)
}

function patchLocalTask(id: string, patch: Partial<LocalTask>): LocalTask {
  const tasks = readLocalTasks()
  const idx = tasks.findIndex((t) => t.id === id)
  if (idx === -1) throw new Error(`Local task ${id} not found`)
  const next: LocalTask = { ...tasks[idx], ...patch, id: tasks[idx].id }
  tasks[idx] = next
  writeLocalTasks(tasks)
  return next
}

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let isQuitting = false
let trayRunningTask: { name: string; elapsedSeconds: number; isPaused: boolean } | null = null

function configureClientFromStore() {
  const key = store.get('apiKey')
  if (key) configureNotion(key)
}

function formatHMS(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

type TrayIconState = 'idle' | 'running' | 'paused'

function buildTrayIcon(state: TrayIconState): Electron.NativeImage {
  // 16x16 BGRA pixel buffer. Color encodes state.
  const colors: Record<TrayIconState, [number, number, number, number]> = {
    running: [0x55, 0xc4, 0x4f, 0xff], // green
    paused: [0x4f, 0xc4, 0xea, 0xff], // yellow
    idle: [0x80, 0x80, 0x80, 0xff], // gray
  }
  const img = nativeImage.createEmpty()
  img.addRepresentation({
    width: 16,
    height: 16,
    scaleFactor: 1,
    buffer: Buffer.from(new Array(16 * 16).fill(0).flatMap(() => colors[state])),
  })
  return img
}

function rebuildTrayMenu() {
  if (!tray) return
  const items: Electron.MenuItemConstructorOptions[] = [
    {
      label: mainWindow?.isVisible() ? 'Hide Window' : 'Show Window',
      click: () => {
        if (!mainWindow) return
        if (mainWindow.isVisible()) mainWindow.hide()
        else {
          mainWindow.show()
          mainWindow.focus()
        }
      },
    },
  ]

  if (trayRunningTask) {
    const verb = trayRunningTask.isPaused ? 'Paused' : 'Tracking'
    items.push({ type: 'separator' })
    items.push({
      label: `${verb}: ${trayRunningTask.name} — ${formatHMS(trayRunningTask.elapsedSeconds)}`,
      enabled: false,
    })
    if (trayRunningTask.isPaused) {
      items.push({
        label: 'Resume timer',
        click: () => {
          mainWindow?.webContents.send('timer:resume-requested')
        },
      })
    } else {
      items.push({
        label: 'Pause timer',
        click: () => {
          mainWindow?.webContents.send('timer:pause-requested')
        },
      })
    }
    items.push({
      label: 'Stop current timer',
      click: () => {
        mainWindow?.webContents.send('timer:stop-requested')
      },
    })
  }

  items.push({ type: 'separator' })
  items.push({
    label: 'Quit',
    click: () => {
      isQuitting = true
      app.quit()
    },
  })

  tray.setContextMenu(Menu.buildFromTemplate(items))
  tray.setToolTip(
    trayRunningTask
      ? `TaskTimer — ${trayRunningTask.isPaused ? 'paused' : 'running'} ` +
          `${trayRunningTask.name} ${formatHMS(trayRunningTask.elapsedSeconds)}`
      : 'TaskTimer (idle)',
  )
}

function createTray() {
  if (tray) return
  tray = new Tray(buildTrayIcon('idle'))
  tray.on('click', () => {
    if (!mainWindow) return
    if (mainWindow.isVisible()) mainWindow.hide()
    else {
      mainWindow.show()
      mainWindow.focus()
    }
  })
  rebuildTrayMenu()
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 780,
    minWidth: 900,
    minHeight: 700,
    backgroundColor: '#0a0a0a',
    frame: false,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 14, y: 14 },
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  mainWindow.once('ready-to-show', () => mainWindow?.show())

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault()
      mainWindow?.hide()
      rebuildTrayMenu()
    }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

function registerIpc() {
  ipcMain.handle('notion:getTasks', async (): Promise<Task[]> => {
    const dbId = store.get('databaseId') ?? DEFAULT_DATABASE_ID
    return getTasks(dbId)
  })

  ipcMain.handle(
    'notion:addTime',
    async (_e, payload: { taskId: string; addMinutes: number }) => {
      return addTime(payload.taskId, payload.addMinutes)
    },
  )

  ipcMain.handle(
    'notion:updateStatus',
    async (_e, payload: { taskId: string; status: NotionStatus }) => {
      return updateStatus(payload.taskId, payload.status)
    },
  )

  ipcMain.handle(
    'notion:testConnection',
    async (_e, payload: { apiKey: string; databaseId: string }) => {
      configureNotion(payload.apiKey)
      const result = await testConnection(payload.databaseId)
      // Restore the stored key after the test (if any).
      const stored = store.get('apiKey')
      if (stored) configureNotion(stored)
      return result
    },
  )

  ipcMain.handle('settings:getApiKey', () => store.get('apiKey'))
  ipcMain.handle('settings:setApiKey', (_e, payload: { apiKey: string }) => {
    store.set('apiKey', payload.apiKey)
    configureNotion(payload.apiKey)
    resetNotionCache()
  })
  ipcMain.handle('settings:getDatabaseId', () => store.get('databaseId') ?? DEFAULT_DATABASE_ID)
  ipcMain.handle('settings:setDatabaseId', (_e, payload: { databaseId: string }) => {
    store.set('databaseId', payload.databaseId)
  })
  ipcMain.handle('settings:getFilters', () => store.get('filters'))
  ipcMain.handle(
    'settings:setFilters',
    (_e, payload: { status: string; priority: string; search: string }) => {
      store.set('filters', payload)
    },
  )
  ipcMain.handle('settings:isConfigured', () => Boolean(store.get('apiKey')))

  // ---------- Local tasks ----------
  ipcMain.handle('localTasks:list', (): LocalTask[] => readLocalTasks())

  ipcMain.handle(
    'localTasks:create',
    (
      _e,
      payload: {
        name: string
        status?: NotionStatus
        priority?: NotionPriority | null
        category?: string | null
        blocker?: string | null
      },
    ): LocalTask => {
      const newTask: LocalTask = {
        id: randomUUID(),
        name: payload.name.trim() || 'Untitled task',
        status: payload.status ?? '🔲 To Do',
        priority: payload.priority ?? null,
        category: payload.category?.trim() || null,
        blocker: payload.blocker?.trim() || null,
        timeSpentMinutes: 0,
        createdAt: new Date().toISOString(),
      }
      const tasks = readLocalTasks()
      tasks.unshift(newTask)
      writeLocalTasks(tasks)
      ensureCategoryRegistered(newTask.category)
      return newTask
    },
  )

  ipcMain.handle(
    'localTasks:update',
    (
      _e,
      payload: {
        id: string
        patch: Partial<Omit<LocalTask, 'id' | 'timeSpentMinutes' | 'createdAt'>>
      },
    ): LocalTask => {
      const cleanPatch: Partial<Omit<LocalTask, 'id' | 'timeSpentMinutes' | 'createdAt'>> = {
        ...payload.patch,
        category: payload.patch.category?.toString().trim() || null,
        blocker: payload.patch.blocker?.toString().trim() || null,
      }
      if (typeof payload.patch.name === 'string') {
        const trimmed = payload.patch.name.trim()
        if (trimmed) cleanPatch.name = trimmed
        else delete cleanPatch.name
      }
      const result = patchLocalTask(payload.id, cleanPatch)
      ensureCategoryRegistered(result.category)
      return result
    },
  )

  ipcMain.handle('localTasks:delete', (_e, payload: { id: string }): void => {
    const tasks = readLocalTasks().filter((t) => t.id !== payload.id)
    writeLocalTasks(tasks)
  })

  ipcMain.handle(
    'localTasks:addTime',
    (_e, payload: { taskId: string; addMinutes: number }): LocalTask => {
      const tasks = readLocalTasks()
      const idx = tasks.findIndex((t) => t.id === payload.taskId)
      if (idx === -1) throw new Error(`Local task ${payload.taskId} not found`)
      const next = Math.round((tasks[idx].timeSpentMinutes + payload.addMinutes) * 100) / 100
      tasks[idx] = { ...tasks[idx], timeSpentMinutes: next }
      writeLocalTasks(tasks)
      return tasks[idx]
    },
  )

  ipcMain.handle(
    'localTasks:updateStatus',
    (_e, payload: { taskId: string; status: NotionStatus }): LocalTask => {
      return patchLocalTask(payload.taskId, { status: payload.status })
    },
  )

  // ---------- Categories ----------
  ipcMain.handle('categories:list', (): string[] => readCategories())

  ipcMain.handle('categories:create', (_e, payload: { name: string }): string[] => {
    const trimmed = payload.name.trim()
    if (!trimmed) return readCategories()
    const cats = readCategories()
    if (!cats.includes(trimmed)) {
      cats.push(trimmed)
      cats.sort((a, b) => a.localeCompare(b))
      writeCategories(cats)
    }
    return cats
  })

  ipcMain.handle(
    'categories:rename',
    (_e, payload: { from: string; to: string }): { categories: string[]; tasks: LocalTask[] } => {
      const from = payload.from.trim()
      const to = payload.to.trim()
      if (!from || !to || from === to) {
        return { categories: readCategories(), tasks: readLocalTasks() }
      }
      const cats = readCategories().map((c) => (c === from ? to : c))
      const dedup = Array.from(new Set(cats)).sort((a, b) => a.localeCompare(b))
      writeCategories(dedup)

      const tasks = readLocalTasks().map((t) =>
        t.category === from ? { ...t, category: to } : t,
      )
      writeLocalTasks(tasks)

      return { categories: dedup, tasks }
    },
  )

  ipcMain.handle(
    'categories:delete',
    (_e, payload: { name: string }): { categories: string[]; tasks: LocalTask[] } => {
      const target = payload.name.trim()
      const cats = readCategories().filter((c) => c !== target)
      writeCategories(cats)

      const tasks = readLocalTasks().map((t) =>
        t.category === target ? { ...t, category: null } : t,
      )
      writeLocalTasks(tasks)

      return { categories: cats, tasks }
    },
  )

  ipcMain.handle(
    'tray:setRunning',
    (
      _e,
      payload: { taskName: string | null; elapsedSeconds: number; isPaused?: boolean },
    ) => {
      if (payload.taskName) {
        trayRunningTask = {
          name: payload.taskName,
          elapsedSeconds: payload.elapsedSeconds,
          isPaused: Boolean(payload.isPaused),
        }
        tray?.setImage(buildTrayIcon(trayRunningTask.isPaused ? 'paused' : 'running'))
      } else {
        trayRunningTask = null
        tray?.setImage(buildTrayIcon('idle'))
      }
      rebuildTrayMenu()
    },
  )

  ipcMain.handle('window:minimize', () => mainWindow?.minimize())
  ipcMain.handle('window:maximize', () => {
    if (!mainWindow) return
    if (mainWindow.isMaximized()) mainWindow.unmaximize()
    else mainWindow.maximize()
  })
  ipcMain.handle('window:close', () => mainWindow?.close())
}

app.whenReady().then(() => {
  configureClientFromStore()
  registerIpc()
  createWindow()
  createTray()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
    else mainWindow?.show()
  })
})

app.on('window-all-closed', () => {
  // Keep app alive in tray. The mere presence of this handler suppresses the
  // default quit-on-all-closed behavior on Windows/Linux; macOS keeps apps
  // alive by default.
})

app.on('before-quit', async (e) => {
  if (!mainWindow || mainWindow.webContents.isDestroyed()) return
  if (!trayRunningTask) return

  // A timer is running — flush it to the backing store before quitting.
  e.preventDefault()
  isQuitting = true

  const replyChannel = `timer:force-stop-done:${Date.now()}`
  await new Promise<void>((resolve) => {
    ipcMain.once(replyChannel, () => resolve())
    mainWindow!.webContents.send('timer:force-stop', replyChannel)
    setTimeout(resolve, 5000) // hard ceiling so quit cannot hang
  })

  app.quit()
})
