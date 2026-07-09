import { useState } from 'react'

interface Props {
  onUnlock: (passphrase: string) => Promise<string | null>
  initialError?: string | null
}

export function UnlockScreen({ onUnlock, initialError }: Props): JSX.Element {
  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState<string | null>(initialError ?? null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!passphrase || busy) return
    setBusy(true)
    setError(null)
    const err = await onUnlock(passphrase)
    setBusy(false)
    if (err) setError(err)
    else setPassphrase('')
  }

  return (
    <div className="center">
      <form className="unlock" onSubmit={submit}>
        <h1>authfree</h1>
        <p className="muted">Enter your master passphrase to unlock.</p>
        <input
          type="password"
          autoFocus
          value={passphrase}
          placeholder="Master passphrase"
          onChange={(e) => setPassphrase(e.target.value)}
        />
        {error && <div className="error">{error}</div>}
        <button type="submit" disabled={busy || !passphrase}>
          {busy ? 'Unlocking…' : 'Unlock'}
        </button>
      </form>
    </div>
  )
}
