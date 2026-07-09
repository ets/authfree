import type { Account } from '@shared/types'
import { deriveKey, newSalt, open, SCRYPT_PARAMS, seal, type SealedBlob } from './crypto'

// Portable, passphrase-encrypted backup envelope. Self-describing so it can be
// opened on any machine (independent of the OS keychain) for manual multi-device sync.
interface BackupEnvelope extends SealedBlob {
  format: 'authfree-backup'
  v: 1
  kdf: 'scrypt'
  params: { N: number; r: number; p: number }
  salt: string // base64
}

/** Encrypt accounts into a portable backup string. */
export function serializeBackup(accounts: Account[], passphrase: string): string {
  if (!passphrase) throw new Error('A passphrase is required to encrypt the backup')
  const salt = newSalt()
  const key = deriveKey(passphrase, salt)
  const blob = seal(key, Buffer.from(JSON.stringify(accounts), 'utf8'))
  const envelope: BackupEnvelope = {
    format: 'authfree-backup',
    v: 1,
    kdf: 'scrypt',
    params: { ...SCRYPT_PARAMS },
    salt: salt.toString('base64'),
    ...blob
  }
  return JSON.stringify(envelope, null, 2)
}

/** Decrypt a backup string into accounts. Throws a user-facing message on bad input/passphrase. */
export function parseBackup(content: string, passphrase: string): Account[] {
  let env: BackupEnvelope
  try {
    env = JSON.parse(content) as BackupEnvelope
  } catch {
    throw new Error('File is not a valid authfree backup')
  }
  if (env.format !== 'authfree-backup') throw new Error('File is not an authfree backup')
  const salt = Buffer.from(env.salt, 'base64')
  const key = deriveKey(passphrase, salt)
  let plain: Buffer
  try {
    plain = open(key, env)
  } catch {
    throw new Error('Incorrect passphrase or corrupted backup')
  }
  return JSON.parse(plain.toString('utf8')) as Account[]
}
