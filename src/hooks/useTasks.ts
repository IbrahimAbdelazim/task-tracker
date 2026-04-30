import { useCallback, useEffect, useState } from 'react'
import type { NotionStatus, Task, TaskFormValues, TaskMode } from '../types'

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastSynced, setLastSynced] = useState<Date | null>(null)
  const [mode, setMode] = useState<TaskMode>('local')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    const configured = await window.api.settings.isConfigured()
    const nextMode: TaskMode = configured ? 'notion' : 'local'
    setMode(nextMode)
    try {
      if (nextMode === 'notion') {
        const result = await window.api.notion.getTasks()
        setTasks(result)
        const derived = Array.from(
          new Set(result.map((t) => t.category).filter((c): c is string => Boolean(c))),
        ).sort((a, b) => a.localeCompare(b))
        setCategories(derived)
      } else {
        const [taskList, cats] = await Promise.all([
          window.api.localTasks.list(),
          window.api.categories.list(),
        ])
        setTasks(taskList)
        setCategories(cats)
      }
      setLastSynced(new Date())
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load tasks')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const addTime = useCallback(
    async (taskId: string, addMinutes: number) => {
      const updated =
        mode === 'notion'
          ? await window.api.notion.addTime({ taskId, addMinutes })
          : await window.api.localTasks.addTime({ taskId, addMinutes })
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
      return updated
    },
    [mode],
  )

  const updateStatus = useCallback(
    async (taskId: string, status: NotionStatus) => {
      const updated =
        mode === 'notion'
          ? await window.api.notion.updateStatus({ taskId, status })
          : await window.api.localTasks.updateStatus({ taskId, status })
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
      return updated
    },
    [mode],
  )

  const registerLocalCategory = useCallback((name: string | null) => {
    if (!name) return
    const trimmed = name.trim()
    if (!trimmed) return
    setCategories((prev) =>
      prev.includes(trimmed) ? prev : [...prev, trimmed].sort((a, b) => a.localeCompare(b)),
    )
  }, [])

  const createTask = useCallback(
    async (values: TaskFormValues) => {
      const created = await window.api.localTasks.create(values)
      setTasks((prev) => [created, ...prev])
      registerLocalCategory(created.category)
      return created
    },
    [registerLocalCategory],
  )

  const updateTask = useCallback(
    async (id: string, values: TaskFormValues) => {
      const updated = await window.api.localTasks.update({ id, patch: values })
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))
      registerLocalCategory(updated.category)
      return updated
    },
    [registerLocalCategory],
  )

  const deleteTask = useCallback(async (id: string) => {
    await window.api.localTasks.delete({ id })
    setTasks((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const createCategory = useCallback(async (name: string) => {
    const next = await window.api.categories.create({ name })
    setCategories(next)
  }, [])

  const renameCategory = useCallback(async (from: string, to: string) => {
    const result = await window.api.categories.rename({ from, to })
    setCategories(result.categories)
    setTasks(result.tasks)
  }, [])

  const deleteCategory = useCallback(async (name: string) => {
    const result = await window.api.categories.delete({ name })
    setCategories(result.categories)
    setTasks(result.tasks)
  }, [])

  return {
    tasks,
    categories,
    loading,
    error,
    lastSynced,
    mode,
    refresh,
    addTime,
    updateStatus,
    createTask,
    updateTask,
    deleteTask,
    createCategory,
    renameCategory,
    deleteCategory,
  }
}
