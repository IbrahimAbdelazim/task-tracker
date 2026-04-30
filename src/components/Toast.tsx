import type { ToastMessage } from '../types'

interface Props {
  toasts: ToastMessage[]
  onDismiss: (id: number) => void
}

const colorByKind: Record<ToastMessage['kind'], string> = {
  success: 'border-green-500/50 bg-green-500/10 text-green-200',
  error: 'border-red-500/50 bg-red-500/10 text-red-200',
  info: 'border-indigo-500/50 bg-indigo-500/10 text-indigo-200',
}

export function ToastStack({ toasts, onDismiss }: Props) {
  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => onDismiss(t.id)}
          className={`pointer-events-auto cursor-pointer rounded-lg border px-4 py-3 shadow-lg backdrop-blur animate-fade-in ${colorByKind[t.kind]}`}
        >
          {t.message}
        </div>
      ))}
    </div>
  )
}
