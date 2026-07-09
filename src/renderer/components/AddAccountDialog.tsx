import { useState } from 'react'
import type { AddAccountInput } from '@shared/types'

interface Props {
  onClose: () => void
  onAdded: () => void | Promise<void>
  onError: (msg: string) => void
}

type Mode = 'uri' | 'fields'

export function AddAccountDialog({ onClose, onAdded, onError }: Props): JSX.Element {
  const [mode, setMode] = useState<Mode>('uri')
  const [uri, setUri] = useState('')
  const [issuer, setIssuer] = useState('')
  const [label, setLabel] = useState('')
  const [secret, setSecret] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (busy) return
    const input: AddAccountInput =
      mode === 'uri'
        ? { kind: 'uri', uri }
        : { kind: 'fields', issuer, label, secret }
    setBusy(true)
    const res = await window.authfree.accounts.add(input)
    setBusy(false)
    if (res.ok) await onAdded()
    else onError(res.error)
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Add account</h2>
        <div className="tabs">
          <button className={mode === 'uri' ? 'active' : ''} onClick={() => setMode('uri')}>
            Paste otpauth:// URI
          </button>
          <button className={mode === 'fields' ? 'active' : ''} onClick={() => setMode('fields')}>
            Enter manually
          </button>
        </div>

        <form onSubmit={submit}>
          {mode === 'uri' ? (
            <label>
              otpauth:// URI
              <textarea
                autoFocus
                rows={3}
                placeholder="otpauth://totp/Issuer:you@example.com?secret=..."
                value={uri}
                onChange={(e) => setUri(e.target.value)}
              />
            </label>
          ) : (
            <>
              <label>
                Issuer (service name)
                <input autoFocus value={issuer} onChange={(e) => setIssuer(e.target.value)} />
              </label>
              <label>
                Account label (e.g. email)
                <input value={label} onChange={(e) => setLabel(e.target.value)} />
              </label>
              <label>
                Secret (base32)
                <input
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder="JBSWY3DPEHPK3PXP"
                />
              </label>
            </>
          )}
          <div className="modal-actions">
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" disabled={busy}>
              {busy ? 'Adding…' : 'Add'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
