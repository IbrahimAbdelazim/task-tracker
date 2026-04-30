import { useEffect, useState } from 'react'
import { TitleBar } from '../components/TitleBar'

interface Props {
  onSaved: () => void
  onCancel?: () => void
}

const DEFAULT_DATABASE_ID = '32c7ffe437ba47af9f9523dc39ef3553'

export function Settings({ onSaved, onCancel }: Props) {
  const [apiKey, setApiKey] = useState('')
  const [databaseId, setDatabaseId] = useState(DEFAULT_DATABASE_ID)
  const [showKey, setShowKey] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<
    { ok: true; message: string } | { ok: false; message: string } | null
  >(null)

  useEffect(() => {
    ;(async () => {
      const [stored, storedDb] = await Promise.all([
        window.api.settings.getApiKey(),
        window.api.settings.getDatabaseId(),
      ])
      if (stored) setApiKey(stored)
      if (storedDb) setDatabaseId(storedDb)
    })()
  }, [])

  const onTest = async () => {
    if (!apiKey.trim()) {
      setTestResult({ ok: false, message: 'API key is required.' })
      return
    }
    setTesting(true)
    setTestResult(null)
    try {
      const result = await window.api.notion.testConnection({
        apiKey: apiKey.trim(),
        databaseId: databaseId.trim(),
      })
      if (result.ok) {
        setTestResult({ ok: true, message: 'Connected successfully.' })
      } else {
        setTestResult({ ok: false, message: result.error })
      }
    } catch (err: any) {
      setTestResult({ ok: false, message: err?.message ?? 'Connection failed.' })
    } finally {
      setTesting(false)
    }
  }

  const onSave = async () => {
    if (!apiKey.trim() || !databaseId.trim()) {
      setTestResult({ ok: false, message: 'API key and database ID are required.' })
      return
    }
    await window.api.settings.setApiKey({ apiKey: apiKey.trim() })
    await window.api.settings.setDatabaseId({ databaseId: databaseId.trim() })
    onSaved()
  }

  return (
    <div className="flex h-full flex-col">
      <TitleBar />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-2xl flex-col gap-6 p-8">
          <div>
            <h1 className="text-2xl font-bold text-zinc-100">Connect to Notion</h1>
            <p className="mt-1 text-sm text-zinc-400">
              TaskTimer syncs tasks live with your Notion database. Your API key is stored
              securely on this machine and never leaves your computer except to call Notion.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 text-sm leading-relaxed text-zinc-300">
            <h2 className="mb-2 text-base font-semibold text-zinc-100">Setup steps</h2>
            <ol className="ml-5 list-decimal space-y-1.5">
              <li>
                Visit{' '}
                <a
                  href="https://www.notion.so/my-integrations"
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-400 hover:underline"
                >
                  notion.so/my-integrations
                </a>{' '}
                and create a new internal integration.
              </li>
              <li>Copy the integration secret (starts with <code className="rounded bg-bg px-1">secret_</code> or <code className="rounded bg-bg px-1">ntn_</code>).</li>
              <li>
                Open your Notion database, click <strong>...</strong> →{' '}
                <strong>Connections</strong> → add the integration you just created.
              </li>
              <li>Paste your API key and the database ID below, then test the connection.</li>
            </ol>
          </div>

          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-zinc-300">Notion API key</span>
              <div className="flex items-center gap-2">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="secret_…"
                  className="flex-1 rounded-md border border-border bg-bg px-3 py-2 text-sm focus:border-accent focus:outline-none"
                />
                <button
                  onClick={() => setShowKey((s) => !s)}
                  className="rounded-md border border-border bg-bg px-3 py-2 text-sm transition hover:border-accent"
                >
                  {showKey ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-zinc-300">Database ID</span>
              <input
                type="text"
                value={databaseId}
                onChange={(e) => setDatabaseId(e.target.value)}
                className="rounded-md border border-border bg-bg px-3 py-2 font-mono text-sm focus:border-accent focus:outline-none"
              />
            </label>
          </div>

          {testResult && (
            <div
              className={`rounded-md border px-3 py-2 text-sm ${
                testResult.ok
                  ? 'border-green-500/40 bg-green-500/10 text-green-200'
                  : 'border-red-500/40 bg-red-500/10 text-red-200'
              }`}
            >
              {testResult.message}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={onTest}
              disabled={testing}
              className="rounded-md border border-border bg-bg px-4 py-2 text-sm transition hover:border-accent disabled:opacity-50"
            >
              {testing ? 'Testing…' : 'Test Connection'}
            </button>
            <button
              onClick={onSave}
              className="rounded-md border border-accent bg-accent/20 px-4 py-2 text-sm text-indigo-200 transition hover:bg-accent/30"
            >
              Save & Continue
            </button>
            {onCancel && (
              <button
                onClick={onCancel}
                className="ml-auto rounded-md border border-border bg-bg px-4 py-2 text-sm text-zinc-400 transition hover:border-zinc-500 hover:text-zinc-200"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
