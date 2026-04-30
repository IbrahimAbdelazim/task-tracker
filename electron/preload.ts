import { contextBridge, ipcRenderer } from 'electron'
import type { Task, NotionStatus, NotionPriority } from './notion'

const api = {
  platform: process.platform as NodeJS.Platform,
  notion: {
    getTasks: (): Promise<Task[]> => ipcRenderer.invoke('notion:getTasks'),
    addTime: (payload: { taskId: string; addMinutes: number }): Promise<Task> =>
      ipcRenderer.invoke('notion:addTime', payload),
    updateStatus: (payload: { taskId: string; status: NotionStatus }): Promise<Task> =>
      ipcRenderer.invoke('notion:updateStatus', payload),
    testConnection: (payload: { apiKey: string; databaseId: string }): Promise<
      { ok: true; count: number } | { ok: false; error: string }
    > => ipcRenderer.invoke('notion:testConnection', payload),
  },
  categories: {
    list: (): Promise<string[]> => ipcRenderer.invoke('categories:list'),
    create: (payload: { name: string }): Promise<string[]> =>
      ipcRenderer.invoke('categories:create', payload),
    rename: (payload: {
      from: string
      to: string
    }): Promise<{ categories: string[]; tasks: Task[] }> =>
      ipcRenderer.invoke('categories:rename', payload),
    delete: (payload: { name: string }): Promise<{ categories: string[]; tasks: Task[] }> =>
      ipcRenderer.invoke('categories:delete', payload),
  },
  localTasks: {
    list: (): Promise<Task[]> => ipcRenderer.invoke('localTasks:list'),
    create: (payload: {
      name: string
      status?: NotionStatus
      priority?: NotionPriority | null
      category?: string | null
      blocker?: string | null
    }): Promise<Task> => ipcRenderer.invoke('localTasks:create', payload),
    update: (payload: {
      id: string
      patch: {
        name?: string
        status?: NotionStatus
        priority?: NotionPriority | null
        category?: string | null
        blocker?: string | null
      }
    }): Promise<Task> => ipcRenderer.invoke('localTasks:update', payload),
    delete: (payload: { id: string }): Promise<void> =>
      ipcRenderer.invoke('localTasks:delete', payload),
    addTime: (payload: { taskId: string; addMinutes: number }): Promise<Task> =>
      ipcRenderer.invoke('localTasks:addTime', payload),
    updateStatus: (payload: { taskId: string; status: NotionStatus }): Promise<Task> =>
      ipcRenderer.invoke('localTasks:updateStatus', payload),
  },
  settings: {
    getApiKey: (): Promise<string | null> => ipcRenderer.invoke('settings:getApiKey'),
    setApiKey: (payload: { apiKey: string }): Promise<void> =>
      ipcRenderer.invoke('settings:setApiKey', payload),
    getDatabaseId: (): Promise<string | null> => ipcRenderer.invoke('settings:getDatabaseId'),
    setDatabaseId: (payload: { databaseId: string }): Promise<void> =>
      ipcRenderer.invoke('settings:setDatabaseId', payload),
    getFilters: (): Promise<{ status: string; priority: string; search: string } | null> =>
      ipcRenderer.invoke('settings:getFilters'),
    setFilters: (payload: { status: string; priority: string; search: string }): Promise<void> =>
      ipcRenderer.invoke('settings:setFilters', payload),
    isConfigured: (): Promise<boolean> => ipcRenderer.invoke('settings:isConfigured'),
  },
  tray: {
    setRunning: (payload: {
      taskName: string | null
      elapsedSeconds: number
      isPaused?: boolean
    }): Promise<void> => ipcRenderer.invoke('tray:setRunning', payload),
  },
  window: {
    minimize: (): Promise<void> => ipcRenderer.invoke('window:minimize'),
    maximize: (): Promise<void> => ipcRenderer.invoke('window:maximize'),
    close: (): Promise<void> => ipcRenderer.invoke('window:close'),
  },
  on: {
    stopTimerRequested: (handler: () => void) => {
      const listener = () => handler()
      ipcRenderer.on('timer:stop-requested', listener)
      return () => ipcRenderer.removeListener('timer:stop-requested', listener)
    },
    pauseTimerRequested: (handler: () => void) => {
      const listener = () => handler()
      ipcRenderer.on('timer:pause-requested', listener)
      return () => ipcRenderer.removeListener('timer:pause-requested', listener)
    },
    resumeTimerRequested: (handler: () => void) => {
      const listener = () => handler()
      ipcRenderer.on('timer:resume-requested', listener)
      return () => ipcRenderer.removeListener('timer:resume-requested', listener)
    },
    forceStopBeforeQuit: (handler: () => Promise<void> | void) => {
      const listener = async (_e: unknown, replyChannel: string) => {
        await handler()
        ipcRenderer.send(replyChannel)
      }
      ipcRenderer.on('timer:force-stop', listener)
      return () => ipcRenderer.removeListener('timer:force-stop', listener)
    },
  },
}

contextBridge.exposeInMainWorld('api', api)

export type Api = typeof api
