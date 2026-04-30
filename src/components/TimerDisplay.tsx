import { formatHMS } from '../hooks/useTimer'

interface Props {
  seconds: number
  paused?: boolean
}

export function TimerDisplay({ seconds, paused }: Props) {
  return (
    <div
      className={`font-mono text-2xl tabular-nums tracking-wider ${paused ? 'text-yellow-300' : 'text-green-400'}`}
    >
      {formatHMS(seconds)}
    </div>
  )
}
