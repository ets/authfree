import { clipboard } from 'electron'

let pendingClear: NodeJS.Timeout | null = null

/**
 * Copy a code to the clipboard and, if clearSeconds > 0, schedule an auto-clear.
 * The clear only fires if the clipboard still holds this exact code, so a later
 * copy by the user is never clobbered.
 */
export function copyWithAutoClear(code: string, clearSeconds: number): void {
  clipboard.writeText(code)

  if (pendingClear) {
    clearTimeout(pendingClear)
    pendingClear = null
  }
  if (clearSeconds > 0) {
    pendingClear = setTimeout(() => {
      if (clipboard.readText() === code) clipboard.clear()
      pendingClear = null
    }, clearSeconds * 1000)
    // Don't keep the app alive just for the clear timer.
    pendingClear.unref?.()
  }
}
