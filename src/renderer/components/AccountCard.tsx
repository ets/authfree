import { useState } from 'react'
import type { AccountView, CodeTick } from '@shared/types'

interface Props {
  account: AccountView
  tick?: CodeTick
  onCopied: (name: string) => void
  onError: (msg: string) => void
  onRemoved: () => void | Promise<void>
}

function formatCode(code: string): string {
  // Group into two halves for readability, e.g. "123 456".
  if (code.length === 6) return `${code.slice(0, 3)} ${code.slice(3)}`
  if (code.length === 8) return `${code.slice(0, 4)} ${code.slice(4)}`
  return code
}

export function AccountCard({ account, tick, onCopied, onError, onRemoved }: Props): JSX.Element {
  const [copied, setCopied] = useState(false)
  const name = account.issuer || account.label
  const period = tick?.period ?? account.period
  const remaining = tick?.remaining ?? period
  const fraction = remaining / period
  const expiring = remaining <= 5

  const copy = async (): Promise<void> => {
    const res = await window.authfree.clipboard.copyCode(account.id)
    if (res.ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
      onCopied(name)
    } else {
      onError(res.error)
    }
  }

  const remove = async (): Promise<void> => {
    if (!window.confirm(`Remove ${name}? This cannot be undone.`)) return
    const res = await window.authfree.accounts.remove(account.id)
    if (res.ok) await onRemoved()
    else onError(res.error)
  }

  return (
    <li className="card">
      <button className="card-main" onClick={copy} title="Copy code to clipboard">
        <div className="card-text">
          <span className="issuer">{account.issuer}</span>
          {account.label && account.label !== account.issuer && (
            <span className="label">{account.label}</span>
          )}
          <span className={`code${expiring ? ' expiring' : ''}`}>
            {tick ? formatCode(tick.code) : '••• •••'}
          </span>
        </div>
        <div className="card-right">
          <svg className="ring" viewBox="0 0 36 36" width="34" height="34">
            <circle className="ring-bg" cx="18" cy="18" r="16" />
            <circle
              className={`ring-fg${expiring ? ' expiring' : ''}`}
              cx="18"
              cy="18"
              r="16"
              strokeDasharray={`${2 * Math.PI * 16}`}
              strokeDashoffset={`${2 * Math.PI * 16 * (1 - fraction)}`}
            />
            <text x="18" y="22" className="ring-text">
              {remaining}
            </text>
          </svg>
          <span className="copy-hint">{copied ? 'Copied!' : 'Copy'}</span>
        </div>
      </button>
      <button className="remove" onClick={remove} title="Remove account">
        ✕
      </button>
    </li>
  )
}
