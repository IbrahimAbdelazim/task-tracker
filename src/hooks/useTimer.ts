import { useCallback, useEffect, useRef, useState } from 'react'
import type { TimerState } from '../types'

const initialState: TimerState = {
  taskId: null,
  elapsedSeconds: 0,
  isRunning: false,
  isPaused: false,
  sessionStart: null,
}

export function useTimer() {
  const [state, setState] = useState<TimerState>(initialState)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const clearTick = () => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }

  const startTick = () => {
    clearTick()
    intervalRef.current = setInterval(() => {
      setState((s) => (s.isRunning ? { ...s, elapsedSeconds: s.elapsedSeconds + 1 } : s))
    }, 1000)
  }

  useEffect(() => () => clearTick(), [])

  const start = useCallback((taskId: string) => {
    setState({
      taskId,
      elapsedSeconds: 0,
      isRunning: true,
      isPaused: false,
      sessionStart: new Date(),
    })
    startTick()
  }, [])

  const pause = useCallback(() => {
    setState((s) => (s.isRunning ? { ...s, isRunning: false, isPaused: true } : s))
    clearTick()
  }, [])

  const resume = useCallback(() => {
    setState((s) => (s.isPaused ? { ...s, isRunning: true, isPaused: false } : s))
    startTick()
  }, [])

  const reset = useCallback(() => {
    clearTick()
    setState(initialState)
  }, [])

  return { state, start, pause, resume, reset }
}

export function formatHMS(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function formatHM(minutes: number): string {
  if (!minutes || minutes <= 0) return '0m'
  const totalMin = Math.round(minutes)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}
