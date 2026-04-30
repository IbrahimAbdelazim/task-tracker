import type { Task } from '../types'
import { formatHM } from '../hooks/useTimer'

interface Props {
  tasks: Task[]
  sessionMinutes: number
}

function Stat({ label, value, accent }: { label: string; value: string | number; accent?: string }) {
  return (
    <div className="flex flex-col gap-0.5 px-4 py-2">
      <span className="text-xs uppercase tracking-wider text-zinc-500">{label}</span>
      <span className={`text-xl font-semibold ${accent ?? 'text-zinc-100'}`}>{value}</span>
    </div>
  )
}

export function SummaryBar({ tasks, sessionMinutes }: Props) {
  const total = tasks.length
  const inProgress = tasks.filter((t) => t.status === '⚡ In Progress').length
  const blocked = tasks.filter((t) => t.status === '🚧 Blocked').length
  const done = tasks.filter((t) => t.status === '✅ Done').length

  return (
    <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-card p-2 sm:grid-cols-5">
      <Stat label="Total" value={total} />
      <Stat label="In Progress" value={inProgress} accent="text-indigo-400" />
      <Stat label="Blocked" value={blocked} accent="text-red-400" />
      <Stat label="Done" value={done} accent="text-green-400" />
      <Stat label="Session" value={formatHM(sessionMinutes)} accent="text-yellow-300" />
    </div>
  )
}
