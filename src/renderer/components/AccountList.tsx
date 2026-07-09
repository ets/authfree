import type { AccountView, CodeTick } from '@shared/types'
import { AccountCard } from './AccountCard'

interface Props {
  accounts: AccountView[]
  ticks: Record<string, CodeTick>
  onCopied: (name: string) => void
  onError: (msg: string) => void
  onRemoved: () => void | Promise<void>
}

export function AccountList({ accounts, ticks, onCopied, onError, onRemoved }: Props): JSX.Element {
  if (accounts.length === 0) {
    return (
      <div className="empty center muted">
        <p>No accounts yet.</p>
        <p>Click “+ Add” and paste an <code>otpauth://</code> URI to get started.</p>
      </div>
    )
  }
  return (
    <ul className="account-list">
      {accounts.map((a) => (
        <AccountCard
          key={a.id}
          account={a}
          tick={ticks[a.id]}
          onCopied={onCopied}
          onError={onError}
          onRemoved={onRemoved}
        />
      ))}
    </ul>
  )
}
