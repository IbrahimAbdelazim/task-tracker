export type NotionStatus = '🔲 To Do' | '⚡ In Progress' | '🚧 Blocked' | '✅ Done'
export type NotionPriority = '🔴 High' | '🟡 Medium' | '🟢 Low'

export interface Task {
  id: string
  name: string
  status: NotionStatus
  priority: NotionPriority | null
  category: string | null
  blocker: string | null
  timeSpentMinutes: number
}

export interface TimerState {
  taskId: string | null
  elapsedSeconds: number
  isRunning: boolean
  isPaused: boolean
  sessionStart: Date | null
}

export interface FilterState {
  status: 'All' | NotionStatus
  priority: 'All' | NotionPriority
  search: string
}

export interface ToastMessage {
  id: number
  kind: 'success' | 'error' | 'info'
  message: string
}

export interface TaskFormValues {
  name: string
  status: NotionStatus
  priority: NotionPriority | null
  category: string | null
  blocker: string | null
}

export type TaskMode = 'local' | 'notion'

declare global {
  interface Window {
    api: {
      platform: NodeJS.Platform
      notion: {
        getTasks: () => Promise<Task[]>
        addTime: (payload: { taskId: string; addMinutes: number }) => Promise<Task>
        updateStatus: (payload: { taskId: string; status: NotionStatus }) => Promise<Task>
        testConnection: (payload: { apiKey: string; databaseId: string }) => Promise<
          { ok: true; count: number } | { ok: false; error: string }
        >
      }
      categories: {
        list: () => Promise<string[]>
        create: (payload: { name: string }) => Promise<string[]>
        rename: (payload: {
          from: string
          to: string
        }) => Promise<{ categories: string[]; tasks: Task[] }>
        delete: (payload: { name: string }) => Promise<{ categories: string[]; tasks: Task[] }>
      }
      localTasks: {
        list: () => Promise<Task[]>
        create: (payload: {
          name: string
          status?: NotionStatus
          priority?: NotionPriority | null
          category?: string | null
          blocker?: string | null
        }) => Promise<Task>
        update: (payload: {
          id: string
          patch: {
            name?: string
            status?: NotionStatus
            priority?: NotionPriority | null
            category?: string | null
            blocker?: string | null
          }
        }) => Promise<Task>
        delete: (payload: { id: string }) => Promise<void>
        addTime: (payload: { taskId: string; addMinutes: number }) => Promise<Task>
        updateStatus: (payload: { taskId: string; status: NotionStatus }) => Promise<Task>
      }
      settings: {
        getApiKey: () => Promise<string | null>
        setApiKey: (payload: { apiKey: string }) => Promise<void>
        getDatabaseId: () => Promise<string | null>
        setDatabaseId: (payload: { databaseId: string }) => Promise<void>
        getFilters: () => Promise<{ status: string; priority: string; search: string } | null>
        setFilters: (payload: { status: string; priority: string; search: string }) => Promise<void>
        isConfigured: () => Promise<boolean>
      }
      tray: {
        setRunning: (payload: {
          taskName: string | null
          elapsedSeconds: number
          isPaused?: boolean
        }) => Promise<void>
      }
      window: {
        minimize: () => Promise<void>
        maximize: () => Promise<void>
        close: () => Promise<void>
      }
      on: {
        stopTimerRequested: (handler: () => void) => () => void
        pauseTimerRequested: (handler: () => void) => () => void
        resumeTimerRequested: (handler: () => void) => () => void
        forceStopBeforeQuit: (handler: () => Promise<void> | void) => () => void
      }
    }
  }
}
