import { useState } from 'react'
import { Settings } from './screens/Settings'
import { Dashboard } from './screens/Dashboard'

type View = 'settings' | 'dashboard'

export default function App() {
  const [view, setView] = useState<View>('dashboard')
  const [settingsVersion, setSettingsVersion] = useState(0)

  if (view === 'settings') {
    return (
      <Settings
        onSaved={() => {
          setSettingsVersion((v) => v + 1)
          setView('dashboard')
        }}
        onCancel={() => setView('dashboard')}
      />
    )
  }

  return (
    <Dashboard
      settingsVersion={settingsVersion}
      onOpenSettings={() => setView('settings')}
    />
  )
}
