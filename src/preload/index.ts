import { contextBridge, ipcRenderer } from 'electron'
import type {
  AccountMeta,
  AddAccountInput,
  AuthfreeApi,
  CodeTick,
  Settings
} from '@shared/types'
import { CH } from '@shared/ipc'

const api: AuthfreeApi = {
  vault: {
    status: () => ipcRenderer.invoke(CH.vaultStatus),
    unlock: (passphrase?: string) => ipcRenderer.invoke(CH.vaultUnlock, passphrase)
  },
  accounts: {
    list: () => ipcRenderer.invoke(CH.accountsList),
    add: (input: AddAccountInput) => ipcRenderer.invoke(CH.accountsAdd, input),
    update: (id: string, meta: AccountMeta) => ipcRenderer.invoke(CH.accountsUpdate, id, meta),
    remove: (id: string) => ipcRenderer.invoke(CH.accountsRemove, id)
  },
  clipboard: {
    copyCode: (id: string) => ipcRenderer.invoke(CH.clipboardCopy, id)
  },
  backup: {
    export: (passphrase: string) => ipcRenderer.invoke(CH.backupExport, passphrase),
    import: (passphrase: string) => ipcRenderer.invoke(CH.backupImport, passphrase)
  },
  settings: {
    get: () => ipcRenderer.invoke(CH.settingsGet),
    set: (patch: Partial<Settings>) => ipcRenderer.invoke(CH.settingsSet, patch)
  },
  passphrase: {
    set: (current: string | null, next: string | null) =>
      ipcRenderer.invoke(CH.passphraseSet, current, next)
  },
  onTick: (cb: (ticks: CodeTick[]) => void) => {
    const listener = (_e: unknown, ticks: CodeTick[]): void => cb(ticks)
    ipcRenderer.on(CH.tick, listener)
    return () => ipcRenderer.removeListener(CH.tick, listener)
  }
}

contextBridge.exposeInMainWorld('authfree', api)
