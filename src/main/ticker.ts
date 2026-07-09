import type { BrowserWindow } from 'electron'
import type { CodeTick } from '@shared/types'
import { CH } from '@shared/ipc'
import { generateCode, secondsRemaining } from './totp'
import { isUnlocked, listAccounts } from './vault'

let interval: NodeJS.Timeout | null = null

function computeTicks(): CodeTick[] {
  const now = Date.now()
  return listAccounts().map((a) => ({
    id: a.id,
    code: generateCode(a, now),
    remaining: secondsRemaining(a.period, now),
    period: a.period
  }))
}

/** Start pushing per-second code refreshes to the renderer. Idempotent. */
export function startTicker(getWindow: () => BrowserWindow | null): void {
  if (interval) return
  interval = setInterval(() => {
    if (!isUnlocked()) return
    const win = getWindow()
    if (!win || win.isDestroyed()) return
    win.webContents.send(CH.tick, computeTicks())
  }, 1000)
}

export function stopTicker(): void {
  if (interval) {
    clearInterval(interval)
    interval = null
  }
}
