import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TitleBar } from '../components/TitleBar'
import { SummaryBar } from '../components/SummaryBar'
import { FilterBar } from '../components/FilterBar'
import { TaskCard } from '../components/TaskCard'
import { TaskFormModal } from '../components/TaskFormModal'
import { CategoryManagerModal } from '../components/CategoryManagerModal'
import { ToastStack } from '../components/Toast'
import { useTasks } from '../hooks/useTasks'
import { useTimer, formatHM } from '../hooks/useTimer'
import { useToast } from '../hooks/useToast'
import type { FilterState, Task, TaskFormValues } from '../types'

const UNCATEGORIZED = 'Uncategorized'

interface Props {
  onOpenSettings: () => void
  settingsVersion: number
}

const DEFAULT_FILTERS: FilterState = { status: 'All', priority: 'All', search: '' }

function TaskSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-card p-4 animate-pulse">
      <div className="h-4 w-2/3 rounded bg-zinc-800" />
      <div className="mt-3 flex gap-2">
        <div className="h-5 w-20 rounded-full bg-zinc-800" />
        <div className="h-5 w-16 rounded-full bg-zinc-800" />
      </div>
      <div className="mt-4 flex justify-end">
        <div className="h-8 w-24 rounded bg-zinc-800" />
      </div>
    </div>
  )
}

export function Dashboard({ onOpenSettings, settingsVersion }: Props) {
  const {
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
  } = useTasks()
  const { state: timerState, start, pause, resume, reset } = useTimer()
  const { toasts, push, dismiss } = useToast()
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const [sessionMinutes, setSessionMinutes] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [categoryModalOpen, setCategoryModalOpen] = useState(false)

  const tasksRef = useRef<Task[]>([])
  tasksRef.current = tasks
  const timerStateRef = useRef(timerState)
  timerStateRef.current = timerState

  // Restore persisted filters before we start writing them back.
  const filtersRestored = useRef(false)
  useEffect(() => {
    ;(async () => {
      const stored = await window.api.settings.getFilters()
      if (stored) {
        setFilters({
          status: stored.status as FilterState['status'],
          priority: stored.priority as FilterState['priority'],
          search: stored.search,
        })
      }
      filtersRestored.current = true
    })()
  }, [])

  useEffect(() => {
    if (!filtersRestored.current) return
    window.api.settings.setFilters(filters)
  }, [filters])

  // Sync tray. Send the task name as long as a timer exists (running OR paused)
  // so the tray menu can show context and offer resume/pause.
  useEffect(() => {
    const task = tasks.find((t) => t.id === timerState.taskId)
    const hasTimer = Boolean(timerState.taskId && task)
    window.api.tray.setRunning({
      taskName: hasTimer ? task!.name : null,
      elapsedSeconds: timerState.elapsedSeconds,
      isPaused: timerState.isPaused,
    })
  }, [
    tasks,
    timerState.taskId,
    timerState.isRunning,
    timerState.isPaused,
    timerState.elapsedSeconds,
  ])

  const stopAndSync = useCallback(
    async (showToast = true) => {
      const cur = timerStateRef.current
      if (!cur.taskId || cur.elapsedSeconds === 0) {
        reset()
        return
      }
      const taskId = cur.taskId
      const elapsed = cur.elapsedSeconds
      const task = tasksRef.current.find((t) => t.id === taskId)
      const minutes = Math.round((elapsed / 60) * 100) / 100

      reset()
      try {
        await addTime(taskId, minutes)
        setSessionMinutes((m) => m + minutes)
        if (showToast) {
          push('success', `Logged ${minutes.toFixed(2)} min to "${task?.name ?? 'task'}"`)
        }
      } catch (err: any) {
        push('error', `Failed to save time: ${err?.message ?? 'unknown error'}`)
      }
    },
    [addTime, push, reset],
  )

  const onStart = useCallback(
    async (task: Task) => {
      if (timerStateRef.current.taskId && timerStateRef.current.taskId !== task.id) {
        await stopAndSync(false)
      }
      start(task.id)
      if (task.status !== '⚡ In Progress') {
        try {
          await updateStatus(task.id, '⚡ In Progress')
        } catch (err: any) {
          push('error', `Could not update status: ${err?.message ?? 'unknown error'}`)
        }
      }
    },
    [start, stopAndSync, updateStatus, push],
  )

  useEffect(() => {
    const off = window.api.on.stopTimerRequested(() => {
      stopAndSync()
    })
    return off
  }, [stopAndSync])

  useEffect(() => {
    const offPause = window.api.on.pauseTimerRequested(() => pause())
    const offResume = window.api.on.resumeTimerRequested(() => resume())
    return () => {
      offPause()
      offResume()
    }
  }, [pause, resume])

  // Refresh tasks when Settings was just saved — but skip the initial mount
  // (useTasks already triggers its own first load).
  const initialSettingsVersion = useRef(settingsVersion)
  useEffect(() => {
    if (settingsVersion === initialSettingsVersion.current) return
    refresh()
  }, [settingsVersion, refresh])

  useEffect(() => {
    const off = window.api.on.forceStopBeforeQuit(async () => {
      await stopAndSync(false)
    })
    return off
  }, [stopAndSync])

  const filtered = useMemo(() => {
    const term = filters.search.trim().toLowerCase()
    return tasks.filter((t) => {
      if (filters.status !== 'All' && t.status !== filters.status) return false
      if (filters.priority !== 'All' && t.priority !== filters.priority) return false
      if (term && !t.name.toLowerCase().includes(term)) return false
      return true
    })
  }, [tasks, filters])

  const groups = useMemo<Array<{ name: string; tasks: Task[] }>>(() => {
    const buckets = new Map<string, Task[]>()
    for (const t of filtered) {
      const key = t.category ?? UNCATEGORIZED
      const arr = buckets.get(key) ?? []
      arr.push(t)
      buckets.set(key, arr)
    }
    const named = Array.from(buckets.entries())
      .filter(([k]) => k !== UNCATEGORIZED)
      .sort(([a], [b]) => a.localeCompare(b))
    const uncategorized = buckets.get(UNCATEGORIZED) ?? []
    const result = named.map(([name, tasks]) => ({ name, tasks }))
    if (uncategorized.length) result.push({ name: UNCATEGORIZED, tasks: uncategorized })
    return result
  }, [filtered])

  const taskCountsByCategory = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const t of tasks) {
      if (t.category) counts[t.category] = (counts[t.category] ?? 0) + 1
    }
    return counts
  }, [tasks])

  const openCreate = () => {
    setEditingTask(null)
    setModalOpen(true)
  }

  const openEdit = (task: Task) => {
    setEditingTask(task)
    setModalOpen(true)
  }

  const onSaveTask = async (values: TaskFormValues) => {
    try {
      if (editingTask) {
        await updateTask(editingTask.id, values)
        push('success', 'Task updated')
      } else {
        await createTask(values)
        push('success', 'Task created')
      }
    } catch (err: any) {
      push('error', err?.message ?? 'Failed to save task')
    }
  }

  const onCreateCategory = async (name: string) => {
    try {
      await createCategory(name)
    } catch (err: any) {
      push('error', err?.message ?? 'Failed to add category')
    }
  }

  const onRenameCategory = async (from: string, to: string) => {
    try {
      await renameCategory(from, to)
      push('success', `Renamed "${from}" → "${to}"`)
    } catch (err: any) {
      push('error', err?.message ?? 'Failed to rename category')
    }
  }

  const onDeleteCategory = async (name: string) => {
    try {
      await deleteCategory(name)
      push('info', `Deleted category "${name}"`)
    } catch (err: any) {
      push('error', err?.message ?? 'Failed to delete category')
    }
  }

  const onDeleteTask = async (task: Task) => {
    const cur = timerStateRef.current
    const isActive = cur.taskId === task.id
    let prompt = `Delete "${task.name}"? This cannot be undone.`
    if (isActive && cur.elapsedSeconds > 0) {
      const minutes = (cur.elapsedSeconds / 60).toFixed(2)
      prompt =
        `A timer is running on this task with ${minutes} unsaved minutes.\n` +
        `Deleting will discard that time.\n\n` +
        `Delete "${task.name}"?`
    }
    if (!window.confirm(prompt)) return
    if (isActive) reset()
    try {
      await deleteTask(task.id)
      push('info', 'Task deleted')
    } catch (err: any) {
      push('error', err?.message ?? 'Failed to delete task')
    }
  }

  const isLocal = mode === 'local'

  return (
    <div className="flex h-full flex-col">
      <TitleBar showSettings onSettings={onOpenSettings} mode={mode} />

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 p-4">
          <SummaryBar tasks={tasks} sessionMinutes={sessionMinutes} />
          <FilterBar
            filters={filters}
            onChange={setFilters}
            onRefresh={refresh}
            loading={loading}
            lastSynced={lastSynced}
            showRefresh={!isLocal}
            onAddTask={isLocal ? openCreate : undefined}
            onManageCategories={isLocal ? () => setCategoryModalOpen(true) : undefined}
          />

          {error && (
            <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {error}
            </div>
          )}

          {loading && tasks.length === 0 ? (
            <div className="flex flex-col gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <TaskSkeleton key={i} />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            tasks.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card p-10 text-center">
                <h2 className="text-lg font-semibold text-zinc-100">
                  {isLocal ? 'No tasks yet' : 'No tasks in this database'}
                </h2>
                <p className="max-w-md text-sm text-zinc-400">
                  {isLocal
                    ? 'Create your first task to start tracking time. Everything is stored locally on this machine and will be here next time you open the app.'
                    : 'Add some tasks in Notion and click Refresh to sync.'}
                </p>
                {isLocal ? (
                  <button
                    onClick={openCreate}
                    className="mt-2 rounded-md border border-accent bg-accent/20 px-4 py-2 text-sm text-indigo-200 transition hover:bg-accent/30"
                  >
                    + Create your first task
                  </button>
                ) : (
                  <button
                    onClick={refresh}
                    className="mt-2 rounded-md border border-border bg-bg px-4 py-2 text-sm transition hover:border-accent"
                  >
                    Refresh
                  </button>
                )}
                {isLocal && (
                  <p className="pt-3 text-xs text-zinc-500">
                    Want to sync with Notion instead?{' '}
                    <button
                      onClick={onOpenSettings}
                      className="text-indigo-400 hover:underline"
                    >
                      Connect a database
                    </button>
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-zinc-500">
                No tasks match the current filters.
              </div>
            )
          ) : (
            <div className="flex items-start gap-4 overflow-x-auto pb-3">
              {groups.map((group) => {
                const groupMinutes = group.tasks.reduce(
                  (sum, t) => sum + (t.timeSpentMinutes || 0),
                  0,
                )
                return (
                  <section
                    key={group.name}
                    className="flex w-80 shrink-0 flex-col gap-3 rounded-xl border border-border bg-card/40 p-3"
                  >
                    <header className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-200">
                        {group.name}
                      </h3>
                      <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[10px] text-zinc-400">
                        {group.tasks.length}
                      </span>
                      {groupMinutes > 0 && (
                        <span className="ml-auto text-xs text-zinc-500">
                          {formatHM(groupMinutes)}
                        </span>
                      )}
                    </header>

                    <div className="flex flex-col gap-3">
                      {group.tasks.map((task) => {
                        const isActive = timerState.taskId === task.id
                        return (
                          <TaskCard
                            key={task.id}
                            task={task}
                            isActive={isActive}
                            isPaused={isActive && timerState.isPaused}
                            elapsedSeconds={isActive ? timerState.elapsedSeconds : 0}
                            canEdit={isLocal}
                            onStart={() => onStart(task)}
                            onPause={pause}
                            onResume={resume}
                            onStop={() => stopAndSync()}
                            onEdit={() => openEdit(task)}
                            onDelete={() => onDeleteTask(task)}
                          />
                        )
                      })}
                    </div>
                  </section>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <TaskFormModal
        open={modalOpen}
        initial={editingTask}
        categories={categories}
        onSave={onSaveTask}
        onClose={() => setModalOpen(false)}
      />

      <CategoryManagerModal
        open={categoryModalOpen}
        categories={categories}
        taskCounts={taskCountsByCategory}
        onCreate={onCreateCategory}
        onRename={onRenameCategory}
        onDelete={onDeleteCategory}
        onClose={() => setCategoryModalOpen(false)}
      />

      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}
