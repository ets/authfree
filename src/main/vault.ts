import { safeStorage } from 'electron'
import type { Account, VaultStatus } from '@shared/types'
import { deriveKey, newKey, newSalt, open, seal, type SealedBlob } from './crypto'
import { paths, readFileOrNull, writeFileAtomic } from './storage'

// masterkey.bin layout: describes how the random 32-byte master key is wrapped.
// - `safe`: master key encrypted via the OS keychain (Electron safeStorage). Auto-unlock.
// - `pass`: master key sealed under a scrypt-derived KEK. Requires the passphrase.
// Exactly one is active at a time: default => safe, passphrase enabled => pass.
interface MasterKeyFile {
  v: 1
  safe: string | null // base64 of safeStorage.encryptString(masterKeyBase64)
  pass: { salt: string } & SealedBlob | null
}

interface VaultFile extends SealedBlob {
  v: 1
}

// In-memory session state, populated on unlock.
let masterKey: Buffer | null = null
let accounts: Account[] | null = null

function readMasterKeyFile(buf: Buffer | null): MasterKeyFile | null {
  if (!buf) return null
  return JSON.parse(buf.toString('utf8')) as MasterKeyFile
}

async function loadMasterKeyFile(): Promise<MasterKeyFile | null> {
  return readMasterKeyFile(await readFileOrNull(paths().masterKey))
}

export async function getStatus(): Promise<VaultStatus> {
  const mk = await loadMasterKeyFile()
  return {
    initialized: mk !== null,
    hasPassphrase: mk?.pass != null,
    locked: masterKey === null
  }
}

function wrapMasterKey(key: Buffer, passphrase: string | null): MasterKeyFile {
  if (passphrase) {
    const salt = newSalt()
    const kek = deriveKey(passphrase, salt)
    return { v: 1, safe: null, pass: { salt: salt.toString('base64'), ...seal(kek, key) } }
  }
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error(
      'OS keychain encryption is unavailable on this system. Set a master passphrase to secure the vault.'
    )
  }
  const enc = safeStorage.encryptString(key.toString('base64'))
  return { v: 1, safe: enc.toString('base64'), pass: null }
}

function unwrapMasterKey(mk: MasterKeyFile, passphrase?: string): Buffer {
  if (mk.pass) {
    if (!passphrase) throw new Error('A master passphrase is required to unlock the vault')
    const kek = deriveKey(passphrase, Buffer.from(mk.pass.salt, 'base64'))
    try {
      return open(kek, mk.pass)
    } catch {
      throw new Error('Incorrect passphrase')
    }
  }
  if (mk.safe) {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error('OS keychain is unavailable — cannot unlock. Restore from a backup instead.')
    }
    return Buffer.from(safeStorage.decryptString(Buffer.from(mk.safe, 'base64')), 'base64')
  }
  throw new Error('Master key file is corrupt')
}

async function persistVault(): Promise<void> {
  if (!masterKey || !accounts) throw new Error('Vault is locked')
  const blob = seal(masterKey, Buffer.from(JSON.stringify(accounts), 'utf8'))
  const file: VaultFile = { v: 1, ...blob }
  await writeFileAtomic(paths().vault, JSON.stringify(file))
}

async function loadVault(): Promise<Account[]> {
  if (!masterKey) throw new Error('Vault is locked')
  const buf = await readFileOrNull(paths().vault)
  if (!buf) return []
  const file = JSON.parse(buf.toString('utf8')) as VaultFile
  const plain = open(masterKey, file)
  return JSON.parse(plain.toString('utf8')) as Account[]
}

/**
 * Unlock the vault, or initialize it on first run.
 * On first run: a passphrase => passphrase mode, otherwise OS-keychain mode.
 */
export async function unlock(passphrase?: string): Promise<VaultStatus> {
  const mk = await loadMasterKeyFile()
  if (!mk) {
    // First run: create the vault.
    masterKey = newKey()
    const file = wrapMasterKey(masterKey, passphrase ?? null)
    await writeFileAtomic(paths().masterKey, JSON.stringify(file))
    accounts = []
    await persistVault()
    return getStatus()
  }
  masterKey = unwrapMasterKey(mk, passphrase)
  accounts = await loadVault()
  return getStatus()
}

export function isUnlocked(): boolean {
  return masterKey !== null && accounts !== null
}

/** Drop the in-memory master key and decrypted accounts, returning to the locked state. */
export function lock(): void {
  masterKey = null
  accounts = null
}

function requireUnlocked(): Account[] {
  if (!accounts) throw new Error('Vault is locked')
  return accounts
}

export function listAccounts(): Account[] {
  return requireUnlocked().map((a) => ({ ...a }))
}

export function getAccount(id: string): Account | undefined {
  return requireUnlocked().find((a) => a.id === id)
}

export async function addAccount(account: Account): Promise<Account> {
  const list = requireUnlocked()
  list.push(account)
  await persistVault()
  return { ...account }
}

export async function updateAccount(id: string, meta: { issuer: string; label: string }): Promise<Account> {
  const acc = requireUnlocked().find((a) => a.id === id)
  if (!acc) throw new Error('Account not found')
  acc.issuer = meta.issuer
  acc.label = meta.label
  await persistVault()
  return { ...acc }
}

export async function removeAccount(id: string): Promise<void> {
  const list = requireUnlocked()
  const idx = list.findIndex((a) => a.id === id)
  if (idx === -1) throw new Error('Account not found')
  list.splice(idx, 1)
  await persistVault()
}

/** Merge imported accounts, skipping ids that already exist. Returns counts. */
export async function mergeAccounts(incoming: Account[]): Promise<{ imported: number; skipped: number }> {
  const list = requireUnlocked()
  const seen = new Set(list.map((a) => a.id))
  let imported = 0
  let skipped = 0
  for (const acc of incoming) {
    if (seen.has(acc.id)) {
      skipped++
      continue
    }
    list.push(acc)
    seen.add(acc.id)
    imported++
  }
  await persistVault()
  return { imported, skipped }
}

/** Change or remove the master passphrase. Requires the vault to be unlocked. */
export async function setPassphrase(
  current: string | null,
  newPassphrase: string | null
): Promise<VaultStatus> {
  if (!masterKey) throw new Error('Vault is locked')
  const mk = await loadMasterKeyFile()
  if (!mk) throw new Error('Vault is not initialized')
  // Re-verify the current passphrase if one is set.
  if (mk.pass) {
    if (!current) throw new Error('Current passphrase is required')
    unwrapMasterKey(mk, current)
  }
  const rewrapped = wrapMasterKey(masterKey, newPassphrase)
  await writeFileAtomic(paths().masterKey, JSON.stringify(rewrapped))
  return getStatus()
}
