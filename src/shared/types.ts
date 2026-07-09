// Types shared between the main and renderer processes.
// IMPORTANT: `Account` (with the secret) lives only in the main process.
// The renderer only ever sees `AccountView` and `CodeTick` — never the seed.

export type OtpAlgorithm = 'SHA1' | 'SHA256' | 'SHA512'

/** Full account record, including the TOTP secret. Never sent to the renderer. */
export interface Account {
  id: string
  issuer: string
  label: string
  /** Base32-encoded shared secret. */
  secret: string
  algorithm: OtpAlgorithm
  digits: number
  period: number
}

/** Editable, secret-free metadata for an account. */
export interface AccountMeta {
  issuer: string
  label: string
}

/** Account as seen by the renderer — no secret. */
export type AccountView = Omit<Account, 'secret'>

/** One code refresh pushed to the renderer each second. */
export interface CodeTick {
  id: string
  code: string
  /** Seconds remaining in the current period. */
  remaining: number
  period: number
}

export interface VaultStatus {
  /** True before the vault has been unlocked this session. */
  locked: boolean
  /** True if a master passphrase is configured. */
  hasPassphrase: boolean
  /** True if the vault file exists (i.e. not a first run). */
  initialized: boolean
}

export interface Settings {
  /** Seconds before the clipboard auto-clears a copied code. 0 disables clearing. */
  clipboardClearSeconds: number
  theme: 'system' | 'light' | 'dark'
}

/** Input accepted when adding an account: either a raw otpauth URI or explicit fields. */
export type AddAccountInput =
  | { kind: 'uri'; uri: string }
  | {
      kind: 'fields'
      issuer: string
      label: string
      secret: string
      algorithm?: OtpAlgorithm
      digits?: number
      period?: number
    }

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

/** The API surface exposed to the renderer via contextBridge (`window.authfree`). */
export interface AuthfreeApi {
  vault: {
    status(): Promise<VaultStatus>
    unlock(passphrase?: string): Promise<Result<VaultStatus>>
  }
  accounts: {
    list(): Promise<AccountView[]>
    add(input: AddAccountInput): Promise<Result<AccountView>>
    update(id: string, meta: AccountMeta): Promise<Result<AccountView>>
    remove(id: string): Promise<Result<null>>
  }
  clipboard: {
    copyCode(id: string): Promise<Result<{ clearSeconds: number }>>
  }
  backup: {
    export(passphrase: string): Promise<Result<{ path: string; count: number }>>
    import(passphrase: string): Promise<Result<{ imported: number; skipped: number }>>
  }
  settings: {
    get(): Promise<Settings>
    set(patch: Partial<Settings>): Promise<Settings>
  }
  passphrase: {
    /** Enable, change, or (with newPassphrase omitted) disable the master passphrase. */
    set(current: string | null, newPassphrase: string | null): Promise<Result<VaultStatus>>
  }
  /** Subscribe to per-second code refreshes. Returns an unsubscribe function. */
  onTick(cb: (ticks: CodeTick[]) => void): () => void
}
