import { useEffect, useState } from 'react'
import type { NotionPriority, NotionStatus, Task, TaskFormValues } from '../types'

interface Props {
  open: boolean
  initial: Task | null
  categories: string[]
  onSave: (values: TaskFormValues) => Promise<void> | void
  onClose: () => void
}

const STATUS_OPTIONS: NotionStatus[] = ['🔲 To Do', '⚡ In Progress', '🚧 Blocked', '✅ Done']
const PRIORITY_OPTIONS: Array<NotionPriority | ''> = ['', '🔴 High', '🟡 Medium', '🟢 Low']

const empty: TaskFormValues = {
  name: '',
  status: '🔲 To Do',
  priority: null,
  category: null,
  blocker: null,
}

export function TaskFormModal({ open, initial, categories, onSave, onClose }: Props) {
  const [values, setValues] = useState<TaskFormValues>(empty)
  const [saving, setSaving] = useState(false)
  const [addingNew, setAddingNew] = useState(false)
  const [newCat, setNewCat] = useState('')

  useEffect(() => {
    if (!open) return
    setAddingNew(false)
    setNewCat('')
    if (initial) {
      setValues({
        name: initial.name,
        status: initial.status,
        priority: initial.priority,
        category: initial.category,
        blocker: initial.blocker,
      })
    } else {
      setValues(empty)
    }
  }, [open, initial])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!values.name.trim()) return
    setSaving(true)
    try {
      await onSave({
        ...values,
        category: values.category?.trim() || null,
        blocker: values.blocker?.trim() || null,
      })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fade-in"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={onSubmit}
        className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-2xl"
      >
        <h2 className="mb-4 text-lg font-semibold text-zinc-100">
          {initial ? 'Edit task' : 'New task'}
        </h2>

        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-wider text-zinc-500">Name</span>
            <input
              autoFocus
              type="text"
              value={values.name}
              onChange={(e) => setValues({ ...values, name: e.target.value })}
              placeholder="What are you working on?"
              className="rounded-md border border-border bg-bg px-3 py-2 text-sm focus:border-accent focus:outline-none"
              required
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs uppercase tracking-wider text-zinc-500">Status</span>
              <select
                value={values.status}
                onChange={(e) => setValues({ ...values, status: e.target.value as NotionStatus })}
                className="rounded-md border border-border bg-bg px-3 py-2 text-sm focus:border-accent focus:outline-none"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs uppercase tracking-wider text-zinc-500">Priority</span>
              <select
                value={values.priority ?? ''}
                onChange={(e) =>
                  setValues({
                    ...values,
                    priority: (e.target.value || null) as NotionPriority | null,
                  })
                }
                className="rounded-md border border-border bg-bg px-3 py-2 text-sm focus:border-accent focus:outline-none"
              >
                {PRIORITY_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p === '' ? '— None —' : p}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-wider text-zinc-500">Category</span>
            {addingNew ? (
              <div className="flex gap-2">
                <input
                  autoFocus
                  type="text"
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      const trimmed = newCat.trim()
                      if (trimmed) {
                        setValues({ ...values, category: trimmed })
                        setAddingNew(false)
                      }
                    }
                    if (e.key === 'Escape') setAddingNew(false)
                  }}
                  placeholder="New category name"
                  className="flex-1 rounded-md border border-border bg-bg px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = newCat.trim()
                    if (trimmed) {
                      setValues({ ...values, category: trimmed })
                      setAddingNew(false)
                    }
                  }}
                  className="rounded-md border border-accent bg-accent/20 px-3 py-2 text-sm text-indigo-200 hover:bg-accent/30"
                >
                  Use
                </button>
                <button
                  type="button"
                  onClick={() => setAddingNew(false)}
                  className="rounded-md border border-border bg-bg px-3 py-2 text-sm hover:border-zinc-500"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <select
                value={values.category ?? ''}
                onChange={(e) => {
                  if (e.target.value === '__new__') {
                    setAddingNew(true)
                    setNewCat('')
                  } else {
                    setValues({ ...values, category: e.target.value || null })
                  }
                }}
                className="rounded-md border border-border bg-bg px-3 py-2 text-sm focus:border-accent focus:outline-none"
              >
                <option value="">— None —</option>
                {/* Show selected category even if it isn't in the known list yet */}
                {values.category && !categories.includes(values.category) && (
                  <option value={values.category}>{values.category}</option>
                )}
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="__new__">+ Add new category…</option>
              </select>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-wider text-zinc-500">
              Blocker (optional)
            </span>
            <textarea
              value={values.blocker ?? ''}
              onChange={(e) => setValues({ ...values, blocker: e.target.value })}
              placeholder="What's stopping this from moving forward?"
              rows={2}
              className="resize-none rounded-md border border-border bg-bg px-3 py-2 text-sm focus:border-accent focus:outline-none"
            />
          </label>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border bg-bg px-3 py-1.5 text-sm transition hover:border-zinc-500"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !values.name.trim()}
            className="rounded-md border border-accent bg-accent/20 px-4 py-1.5 text-sm text-indigo-200 transition hover:bg-accent/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Saving…' : initial ? 'Save changes' : 'Create task'}
          </button>
        </div>
      </form>
    </div>
  )
}
