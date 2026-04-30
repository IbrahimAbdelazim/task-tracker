import { useEffect, useState } from 'react'

interface Props {
  open: boolean
  categories: string[]
  taskCounts: Record<string, number>
  onCreate: (name: string) => Promise<void>
  onRename: (from: string, to: string) => Promise<void>
  onDelete: (name: string) => Promise<void>
  onClose: () => void
}

export function CategoryManagerModal({
  open,
  categories,
  taskCounts,
  onCreate,
  onRename,
  onDelete,
  onClose,
}: Props) {
  const [newName, setNewName] = useState('')
  const [editing, setEditing] = useState<{ name: string; value: string } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editing) setEditing(null)
        else onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, editing, onClose])

  if (!open) return null

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newName.trim()
    if (!trimmed) return
    setBusy(true)
    try {
      await onCreate(trimmed)
      setNewName('')
    } finally {
      setBusy(false)
    }
  }

  const submitRename = async () => {
    if (!editing) return
    const trimmed = editing.value.trim()
    if (!trimmed || trimmed === editing.name) {
      setEditing(null)
      return
    }
    setBusy(true)
    try {
      await onRename(editing.name, trimmed)
      setEditing(null)
    } finally {
      setBusy(false)
    }
  }

  const confirmDelete = async (name: string) => {
    const count = taskCounts[name] ?? 0
    const msg =
      count === 0
        ? `Delete category "${name}"?`
        : `Delete category "${name}"? ${count} task${count === 1 ? '' : 's'} will be uncategorized.`
    if (!window.confirm(msg)) return
    setBusy(true)
    try {
      await onDelete(name)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-zinc-100">Manage categories</h2>
          <button
            onClick={onClose}
            className="rounded-md px-2 py-1 text-xs text-zinc-500 hover:bg-bg hover:text-zinc-200"
          >
            Close
          </button>
        </div>

        <form onSubmit={submitCreate} className="mb-4 flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New category name"
            className="flex-1 rounded-md border border-border bg-bg px-3 py-2 text-sm focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !newName.trim()}
            className="rounded-md border border-accent bg-accent/20 px-3 py-2 text-sm text-indigo-200 transition hover:bg-accent/30 disabled:opacity-50"
          >
            Add
          </button>
        </form>

        <div className="max-h-80 overflow-y-auto">
          {categories.length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-zinc-500">
              No categories yet. Add one above or assign one when creating a task.
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
              {categories.map((cat) => {
                const isEditing = editing?.name === cat
                const count = taskCounts[cat] ?? 0
                return (
                  <li
                    key={cat}
                    className="flex items-center gap-2 px-3 py-2 text-sm"
                  >
                    {isEditing ? (
                      <input
                        autoFocus
                        type="text"
                        value={editing!.value}
                        onChange={(e) => setEditing({ ...editing!, value: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') submitRename()
                          if (e.key === 'Escape') setEditing(null)
                        }}
                        className="flex-1 rounded-md border border-border bg-bg px-2 py-1 text-sm focus:border-accent focus:outline-none"
                      />
                    ) : (
                      <>
                        <span className="flex-1 truncate text-zinc-100">{cat}</span>
                        <span className="text-xs text-zinc-500">
                          {count} task{count === 1 ? '' : 's'}
                        </span>
                      </>
                    )}
                    <div className="flex shrink-0 items-center gap-1">
                      {isEditing ? (
                        <>
                          <button
                            onClick={submitRename}
                            disabled={busy}
                            className="rounded-md border border-accent bg-accent/20 px-2 py-1 text-xs text-indigo-200 hover:bg-accent/30 disabled:opacity-50"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditing(null)}
                            className="rounded-md border border-border bg-bg px-2 py-1 text-xs text-zinc-300 hover:border-zinc-500"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => setEditing({ name: cat, value: cat })}
                            className="rounded-md border border-border bg-bg px-2 py-1 text-xs text-zinc-300 hover:border-accent"
                          >
                            Rename
                          </button>
                          <button
                            onClick={() => confirmDelete(cat)}
                            disabled={busy}
                            className="rounded-md border border-red-500/40 bg-red-500/10 px-2 py-1 text-xs text-red-200 hover:bg-red-500/20 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
