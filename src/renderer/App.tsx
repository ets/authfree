import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AccountView, CodeTick, Settings, VaultStatus } from '@shared/types'
import { UnlockScreen } from './components/UnlockScreen'
import { AccountList } from './components/AccountList'
import { AddAccountDialog } from './components/AddAccountDialog'
import { SettingsDialog } from './components/SettingsDialog'

type Phase = 'loading' | 'locked' | 'ready'

export function App(): JSX.Element {
  const [phase, setPhase] = useState<Phase>('loading')
  const [status, setStatus] = useState<VaultStatus | null>(null)
  const [accounts, setAccounts] = useState<AccountView[]>([])
  const [ticks, setTicks] = useState<Record<string, CodeTick>>({})
  const [settings, setSettings] = useState<Settings | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [banner, setBanner] = useState<string | null>(null)

  const refreshAccounts = useCallback(async () => {
    setAccounts(await window.authfree.accounts.list())
  }, [])

  const enterReady = useCallback(async () => {
    setSettings(await window.authfree.settings.get())
    await refreshAccounts()
    setPhase('ready')
  }, [refreshAccounts])

  // Initial load: auto-unlock via OS keychain unless a passphrase is required.
  useEffect(() => {
    void (async () => {
      const s = await window.authfree.vault.status()
      setStatus(s)
      if (s.hasPassphrase) {
        setPhase('locked')
        return
      }
      const res = await window.authfree.vault.unlock()
      if (res.ok) {
        setStatus(res.value)
        await enterReady()
      } else {
        setBanner(res.error)
        setPhase('locked')
      }
    })()
  }, [enterReady])

  // Apply the selected theme to the document root.
  useEffect(() => {
    document.documentElement.dataset.theme = settings?.theme ?? 'system'
  }, [settings?.theme])

  // Subscribe to per-second code refreshes once ready.
  useEffect(() => {
    if (phase !== 'ready') return
    const unsub = window.authfree.onTick((incoming) => {
      setTicks((prev) => {
        const next = { ...prev }
        for (const t of incoming) next[t.id] = t
        return next
      })
    })
    return unsub
  }, [phase])

  const handleUnlock = useCallback(
    async (passphrase: string) => {
      const res = await window.authfree.vault.unlock(passphrase)
      if (!res.ok) return res.error
      setStatus(res.value)
      await enterReady()
      return null
    },
    [enterReady]
  )

  const flash = useCallback((msg: string) => {
    setBanner(msg)
    window.setTimeout(() => setBanner((b) => (b === msg ? null : b)), 4000)
  }, [])

  const sorted = useMemo(
    () => [...accounts].sort((a, b) => (a.issuer + a.label).localeCompare(b.issuer + b.label)),
    [accounts]
  )

  if (phase === 'loading') {
    return <div className="center muted">Loading…</div>
  }

  if (phase === 'locked') {
    return <UnlockScreen onUnlock={handleUnlock} initialError={banner} />
  }

  return (
    <div className="app">
      <header className="topbar">
        <h1>authfree</h1>
        <div className="actions">
          <button onClick={() => setShowAdd(true)} title="Add account">+ Add</button>
          <button onClick={() => setShowSettings(true)} title="Settings">⚙</button>
        </div>
      </header>

      {banner && <div className="banner" onClick={() => setBanner(null)}>{banner}</div>}

      <AccountList
        accounts={sorted}
        ticks={ticks}
        onCopied={(name) => flash(`Copied ${name} code to clipboard`)}
        onError={flash}
        onRemoved={refreshAccounts}
      />

      {showAdd && (
        <AddAccountDialog
          onClose={() => setShowAdd(false)}
          onAdded={async () => {
            setShowAdd(false)
            await refreshAccounts()
          }}
          onError={flash}
        />
      )}

      {showSettings && settings && status && (
        <SettingsDialog
          settings={settings}
          status={status}
          onClose={() => setShowSettings(false)}
          onSettingsChange={setSettings}
          onStatusChange={setStatus}
          onError={flash}
          onInfo={flash}
        />
      )}
    </div>
  )
}
