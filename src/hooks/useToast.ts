import { useCallback, useState } from 'react'
import type { ToastMessage } from '../types'

let nextId = 1

export function useToast() {
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const push = useCallback((kind: ToastMessage['kind'], message: string) => {
    const id = nextId++
    setToasts((prev) => [...prev, { id, kind, message }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3000)
  }, [])

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  return { toasts, push, dismiss }
}
