import { useEffect, useState } from 'react'
import type { FilterState, NotionPriority, NotionStatus } from '../types'

interface Props {
  filters: FilterState
  onChange: (next: FilterState) => void
  onRefresh: () => void
  loading: boolean
  lastSynced: Date | null
  showRefresh?: boolean
  onAddTask?: () => void
  onManageCategories?: () => void
}

const STATUS_OPTIONS: Array<'All' | NotionStatus> = [
  'All',
  '🔲 To Do',
  '⚡ In Progress',
  '🚧 Blocked',
  '✅ Done',
]

const PRIORITY_OPTIONS: Array<'All' | NotionPriority> = ['All', '🔴 High', '🟡 Medium', '🟢 Low']

function LastSyncedLabel({ value }: { value: Date | null }) {
  // Re-render every 30s so "5s ago" eventually becomes "1m ago" without
  // depending on something else in the tree to trigger an update.
  const [, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30_000)
    return () => clearInterval(id)
  }, [])
  return <span className="text-xs text-zinc-500">Last synced {relativeTime(value)}</span>
}

function relativeTime(d: Date | null): string {
  if (!d) return 'never'
  const sec = Math.round((Date.now() - d.getTime()) / 1000)
  if (sec < 5) return 'just now'
  if (sec < 60) return `${sec}s ago`
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`
  return `${Math.floor(sec / 3600)}h ago`
}

export function FilterBar({
  filters,
  onChange,
  onRefresh,
  loading,
  lastSynced,
  showRefresh = true,
  onAddTask,
  onManageCategories,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
      <select
        value={filters.status}
        onChange={(e) => onChange({ ...filters, status: e.target.value as FilterState['status'] })}
        className="no-drag rounded-md border border-border bg-bg px-3 py-1.5 text-sm focus:border-accent focus:outline-none"
      >
        {STATUS_OPTIONS.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>

      <select
        value={filters.priority}
        onChange={(e) =>
          onChange({ ...filters, priority: e.target.value as FilterState['priority'] })
        }
        className="no-drag rounded-md border border-border bg-bg px-3 py-1.5 text-sm focus:border-accent focus:outline-none"
      >
        {PRIORITY_OPTIONS.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>

      <input
        type="text"
        value={filters.search}
        placeholder="Search tasks…"
        onChange={(e) => onChange({ ...filters, search: e.target.value })}
        className="no-drag flex-1 min-w-[180px] rounded-md border border-border bg-bg px-3 py-1.5 text-sm focus:border-accent focus:outline-none"
      />

      {onAddTask && (
        <button
          onClick={onAddTask}
          className="no-drag rounded-md border border-accent bg-accent/20 px-3 py-1.5 text-sm text-indigo-200 transition hover:bg-accent/30"
        >
          + New Task
        </button>
      )}

      {onManageCategories && (
        <button
          onClick={onManageCategories}
          className="no-drag rounded-md border border-border bg-bg px-3 py-1.5 text-sm transition hover:border-accent"
        >
          Categories
        </button>
      )}

      {showRefresh && (
        <>
          <button
            onClick={onRefresh}
            disabled={loading}
            className="no-drag rounded-md border border-border bg-bg px-3 py-1.5 text-sm transition hover:border-accent disabled:opacity-50"
          >
            {loading ? 'Syncing…' : 'Refresh'}
          </button>
          <LastSyncedLabel value={lastSynced} />
        </>
      )}
    </div>
  )
}
