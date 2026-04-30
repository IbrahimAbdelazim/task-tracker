import type { NotionPriority, NotionStatus, Task } from '../types'
import { TimerDisplay } from './TimerDisplay'
import { formatHM } from '../hooks/useTimer'

interface Props {
  task: Task
  isActive: boolean
  isPaused: boolean
  elapsedSeconds: number
  canEdit?: boolean
  onStart: () => void
  onPause: () => void
  onResume: () => void
  onStop: () => void
  onEdit?: () => void
  onDelete?: () => void
}

const STATUS_CLASS: Record<NotionStatus, string> = {
  '🔲 To Do': 'bg-zinc-700/40 text-zinc-200 border-zinc-600/50',
  '⚡ In Progress': 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
  '🚧 Blocked': 'bg-red-500/15 text-red-300 border-red-500/40',
  '✅ Done': 'bg-green-500/15 text-green-300 border-green-500/40',
}

const PRIORITY_CLASS: Record<NotionPriority, string> = {
  '🔴 High': 'bg-red-500/15 text-red-300 border-red-500/40',
  '🟡 Medium': 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40',
  '🟢 Low': 'bg-green-500/15 text-green-300 border-green-500/40',
}

function Badge({ children, className }: { children: React.ReactNode; className: string }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs ${className}`}>
      {children}
    </span>
  )
}

function Button({
  variant = 'default',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'danger' | 'warning'
}) {
  const styles: Record<string, string> = {
    default: 'border-border bg-bg hover:border-accent',
    primary: 'border-accent bg-accent/20 text-indigo-200 hover:bg-accent/30',
    warning: 'border-yellow-500/40 bg-yellow-500/10 text-yellow-200 hover:bg-yellow-500/20',
    danger: 'border-red-500/40 bg-red-500/10 text-red-200 hover:bg-red-500/20',
  }
  return (
    <button
      {...props}
      className={`no-drag rounded-md border px-3 py-1.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${props.className ?? ''}`}
    />
  )
}

export function TaskCard({
  task,
  isActive,
  isPaused,
  elapsedSeconds,
  canEdit,
  onStart,
  onPause,
  onResume,
  onStop,
  onEdit,
  onDelete,
}: Props) {
  const isBlocked = task.status === '🚧 Blocked' || Boolean(task.blocker)
  const isDone = task.status === '✅ Done'

  const cardClasses = [
    'rounded-xl border bg-card p-4 transition',
    isActive && !isPaused ? 'animate-glow border-green-500/60' : 'border-border',
    isBlocked ? 'border-l-4 border-l-red-500' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={cardClasses}>
      {task.blocker && (
        <div className="mb-3 flex items-start gap-2 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          <span className="font-semibold">Blocker:</span>
          <span>{task.blocker}</span>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold text-zinc-100">{task.name}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Badge className={STATUS_CLASS[task.status]}>{task.status}</Badge>
            {task.priority && (
              <Badge className={PRIORITY_CLASS[task.priority]}>{task.priority}</Badge>
            )}
            {task.category && (
              <Badge className="bg-zinc-700/40 text-zinc-300 border-zinc-600/50">
                {task.category}
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1">
          <span className="text-xs uppercase tracking-wider text-zinc-500">Total</span>
          <span className="text-sm font-medium text-zinc-200">
            {formatHM(task.timeSpentMinutes)}
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-h-[2rem] flex items-center">
          {isActive && <TimerDisplay seconds={elapsedSeconds} paused={isPaused} />}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && !isActive && (
            <>
              <Button onClick={onEdit} title="Edit task">
                ✎ Edit
              </Button>
              <Button variant="danger" onClick={onDelete} title="Delete task">
                ✕
              </Button>
            </>
          )}
          {!isActive && (
            <Button variant="primary" onClick={onStart} disabled={isDone}>
              ▶ Start
            </Button>
          )}
          {isActive && !isPaused && (
            <Button variant="warning" onClick={onPause}>
              ⏸ Pause
            </Button>
          )}
          {isActive && isPaused && (
            <Button variant="primary" onClick={onResume}>
              ▶ Resume
            </Button>
          )}
          {isActive && (
            <Button variant="danger" onClick={onStop}>
              ⏹ Stop
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
