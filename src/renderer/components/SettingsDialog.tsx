import { useState } from 'react'
import type { Settings, VaultStatus } from '@shared/types'

interface Props {
  settings: Settings
  status: VaultStatus
  onClose: () => void
  onSettingsChange: (s: Settings) => void
  onStatusChange: (s: VaultStatus) => void
  onError: (msg: string) => void
  onInfo: (msg: string) => void
}

export function SettingsDialog({
  settings,
  status,
  onClose,
  onSettingsChange,
  onStatusChange,
  onError,
  onInfo
}: Props): JSX.Element {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [backupPass, setBackupPass] = useState('')

  const updateSetting = async (patch: Partial<Settings>): Promise<void> => {
    onSettingsChange(await window.authfree.settings.set(patch))
  }

  const savePassphrase = async (disable: boolean): Promise<void> => {
    const res = await window.authfree.passphrase.set(
      status.hasPassphrase ? current : null,
      disable ? null : next
    )
    if (!res.ok) return onError(res.error)
    onStatusChange(res.value)
    setCurrent('')
    setNext('')
    onInfo(disable ? 'Master passphrase disabled' : 'Master passphrase saved')
  }

  const doExport = async (): Promise<void> => {
    if (!backupPass) return onError('Enter a passphrase to encrypt the backup')
    const res = await window.authfree.backup.export(backupPass)
    if (!res.ok) return onError(res.error)
    setBackupPass('')
    onInfo(`Exported ${res.value.count} account(s)`)
  }

  const doImport = async (): Promise<void> => {
    if (!backupPass) return onError('Enter the backup passphrase')
    const res = await window.authfree.backup.import(backupPass)
    if (!res.ok) return onError(res.error)
    setBackupPass('')
    onInfo(`Imported ${res.value.imported}, skipped ${res.value.skipped}`)
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Settings</h2>

        <section>
          <label>
            Clipboard auto-clear
            <select
              value={settings.clipboardClearSeconds}
              onChange={(e) => updateSetting({ clipboardClearSeconds: Number(e.target.value) })}
            >
              <option value={0}>Never</option>
              <option value={10}>10 seconds</option>
              <option value={20}>20 seconds</option>
              <option value={30}>30 seconds</option>
              <option value={60}>60 seconds</option>
            </select>
          </label>
          <label>
            Theme
            <select
              value={settings.theme}
              onChange={(e) => updateSetting({ theme: e.target.value as Settings['theme'] })}
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
        </section>

        <section>
          <h3>Master passphrase {status.hasPassphrase ? '(enabled)' : '(off)'}</h3>
          {status.hasPassphrase && (
            <label>
              Current passphrase
              <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
            </label>
          )}
          <label>
            {status.hasPassphrase ? 'New passphrase' : 'Set a passphrase'}
            <input type="password" value={next} onChange={(e) => setNext(e.target.value)} />
          </label>
          <div className="row">
            <button disabled={!next} onClick={() => savePassphrase(false)}>
              {status.hasPassphrase ? 'Change' : 'Enable'}
            </button>
            {status.hasPassphrase && (
              <button className="danger" disabled={!current} onClick={() => savePassphrase(true)}>
                Disable
              </button>
            )}
          </div>
        </section>

        <section>
          <h3>Encrypted backup</h3>
          <p className="muted">
            Export an encrypted file you can sync via Dropbox/iCloud/Git, then import it on another
            machine.
          </p>
          <label>
            Backup passphrase
            <input
              type="password"
              value={backupPass}
              onChange={(e) => setBackupPass(e.target.value)}
            />
          </label>
          <div className="row">
            <button onClick={doExport}>Export…</button>
            <button onClick={doImport}>Import…</button>
          </div>
        </section>

        <div className="modal-actions">
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
