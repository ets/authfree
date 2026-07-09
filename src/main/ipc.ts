import { randomUUID } from 'crypto'
import { promises as fs } from 'fs'
import { BrowserWindow, dialog, ipcMain } from 'electron'
import type {
  Account,
  AccountMeta,
  AccountView,
  AddAccountInput,
  Result,
  Settings,
  VaultStatus
} from '@shared/types'
import { CH } from '@shared/ipc'
import { parseBackup, serializeBackup } from './backup'
import { copyWithAutoClear } from './clipboard'
import { generateCode } from './totp'
import { parseAccountInput } from './totp'
import { getSettings, setSettings } from './settings'
import * as vault from './vault'

function toView(a: Account): AccountView {
  const { secret: _secret, ...view } = a
  return view
}

async function ok<T>(fn: () => Promise<T> | T): Promise<Result<T>> {
  try {
    return { ok: true, value: await fn() }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export function registerIpc(getWindow: () => BrowserWindow | null): void {
  ipcMain.handle(CH.vaultStatus, (): Promise<VaultStatus> => vault.getStatus())

  ipcMain.handle(CH.vaultUnlock, (_e, passphrase?: string) =>
    ok<VaultStatus>(() => vault.unlock(passphrase))
  )

  ipcMain.handle(CH.accountsList, (): AccountView[] => vault.listAccounts().map(toView))

  ipcMain.handle(CH.accountsAdd, (_e, input: AddAccountInput) =>
    ok<AccountView>(async () => {
      const parsed = parseAccountInput(input)
      const account: Account = { id: randomUUID(), ...parsed }
      return toView(await vault.addAccount(account))
    })
  )

  ipcMain.handle(CH.accountsUpdate, (_e, id: string, meta: AccountMeta) =>
    ok<AccountView>(async () => toView(await vault.updateAccount(id, meta)))
  )

  ipcMain.handle(CH.accountsRemove, (_e, id: string) =>
    ok<null>(async () => {
      await vault.removeAccount(id)
      return null
    })
  )

  ipcMain.handle(CH.clipboardCopy, (_e, id: string) =>
    ok<{ clearSeconds: number }>(async () => {
      const account = vault.getAccount(id)
      if (!account) throw new Error('Account not found')
      const { clipboardClearSeconds } = await getSettings()
      copyWithAutoClear(generateCode(account), clipboardClearSeconds)
      return { clearSeconds: clipboardClearSeconds }
    })
  )

  ipcMain.handle(CH.backupExport, (_e, passphrase: string) =>
    ok<{ path: string; count: number }>(async () => {
      const accounts = vault.listAccounts()
      const win = getWindow()
      const { canceled, filePath } = await dialog.showSaveDialog(win ?? undefined!, {
        title: 'Export encrypted backup',
        defaultPath: 'authfree-backup.authfree',
        filters: [{ name: 'authfree backup', extensions: ['authfree'] }]
      })
      if (canceled || !filePath) throw new Error('Export canceled')
      await fs.writeFile(filePath, serializeBackup(accounts, passphrase), { mode: 0o600 })
      return { path: filePath, count: accounts.length }
    })
  )

  ipcMain.handle(CH.backupImport, (_e, passphrase: string) =>
    ok<{ imported: number; skipped: number }>(async () => {
      const win = getWindow()
      const { canceled, filePaths } = await dialog.showOpenDialog(win ?? undefined!, {
        title: 'Import encrypted backup',
        properties: ['openFile'],
        filters: [{ name: 'authfree backup', extensions: ['authfree'] }]
      })
      if (canceled || filePaths.length === 0) throw new Error('Import canceled')
      const content = await fs.readFile(filePaths[0], 'utf8')
      const incoming = parseBackup(content, passphrase)
      return vault.mergeAccounts(incoming)
    })
  )

  ipcMain.handle(CH.settingsGet, (): Promise<Settings> => getSettings())
  ipcMain.handle(CH.settingsSet, (_e, patch: Partial<Settings>): Promise<Settings> => setSettings(patch))

  ipcMain.handle(CH.passphraseSet, (_e, current: string | null, next: string | null) =>
    ok<VaultStatus>(() => vault.setPassphrase(current, next))
  )
}
