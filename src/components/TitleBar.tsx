import type { TaskMode } from '../types'

interface Props {
  showSettings?: boolean
  onSettings?: () => void
  mode?: TaskMode
}

const isMac = typeof window !== 'undefined' && window.api?.platform === 'darwin'

function WindowControls() {
  const onMinimize = () => window.api.window.minimize()
  const onMaximize = () => window.api.window.maximize()
  const onClose = () => window.api.window.close()

  return (
    <div className="no-drag flex items-center">
      <button
        onClick={onMinimize}
        aria-label="Minimize"
        className="flex h-8 w-10 items-center justify-center text-zinc-400 transition hover:bg-card hover:text-zinc-100"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M0 5h10" stroke="currentColor" strokeWidth="1" />
        </svg>
      </button>
      <button
        onClick={onMaximize}
        aria-label="Maximize"
        className="flex h-8 w-10 items-center justify-center text-zinc-400 transition hover:bg-card hover:text-zinc-100"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <rect x="0.5" y="0.5" width="9" height="9" stroke="currentColor" />
        </svg>
      </button>
      <button
        onClick={onClose}
        aria-label="Close"
        className="flex h-8 w-10 items-center justify-center text-zinc-400 transition hover:bg-red-500/80 hover:text-white"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path d="M0 0l10 10M10 0L0 10" stroke="currentColor" strokeWidth="1" />
        </svg>
      </button>
    </div>
  )
}

export function TitleBar({ showSettings, onSettings, mode }: Props) {
  return (
    <div className="drag-region flex h-10 items-center justify-between border-b border-border bg-bg">
      <div className={`flex items-center gap-2 ${isMac ? 'pl-20' : 'pl-4'}`}>
        <span className="text-sm font-semibold tracking-wide text-zinc-200">TaskTimer</span>
        {mode && (
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-wider ${
              mode === 'notion'
                ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300'
                : 'border-zinc-700 bg-zinc-800/60 text-zinc-400'
            }`}
            title={mode === 'notion' ? 'Synced with Notion' : 'Local-only mode'}
          >
            {mode === 'notion' ? 'Notion' : 'Local'}
          </span>
        )}
      </div>

      <div className="no-drag flex items-center">
        {showSettings && (
          <button
            onClick={onSettings}
            className="rounded-md px-3 py-1 text-xs text-zinc-400 transition hover:bg-card hover:text-zinc-100"
          >
            Settings
          </button>
        )}
        {!isMac && <WindowControls />}
      </div>
    </div>
  )
}
