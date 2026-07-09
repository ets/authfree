import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto'

// Low-level symmetric crypto shared by the vault and the backup envelope.
// AES-256-GCM for confidentiality + integrity; scrypt for passphrase KDF.

export const KEY_LEN = 32 // 256-bit
const IV_LEN = 12 // GCM standard nonce length
const TAG_LEN = 16

export const SCRYPT_PARAMS = { N: 1 << 15, r: 8, p: 1 } as const

export interface SealedBlob {
  iv: string // base64
  tag: string // base64
  ciphertext: string // base64
}

/** Encrypt plaintext with a raw 32-byte key. */
export function seal(key: Buffer, plaintext: Buffer): SealedBlob {
  const iv = randomBytes(IV_LEN)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const tag = cipher.getAuthTag()
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: ciphertext.toString('base64')
  }
}

/** Decrypt a sealed blob with a raw 32-byte key. Throws if the key is wrong or data is tampered. */
export function open(key: Buffer, blob: SealedBlob): Buffer {
  const iv = Buffer.from(blob.iv, 'base64')
  const tag = Buffer.from(blob.tag, 'base64')
  if (tag.length !== TAG_LEN) throw new Error('Invalid authentication tag')
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(Buffer.from(blob.ciphertext, 'base64')), decipher.final()])
}

/** Derive a 32-byte key from a passphrase and salt using scrypt. */
export function deriveKey(passphrase: string, salt: Buffer): Buffer {
  return scryptSync(passphrase, salt, KEY_LEN, {
    N: SCRYPT_PARAMS.N,
    r: SCRYPT_PARAMS.r,
    p: SCRYPT_PARAMS.p,
    maxmem: 256 * 1024 * 1024
  })
}

export function newKey(): Buffer {
  return randomBytes(KEY_LEN)
}

export function newSalt(): Buffer {
  return randomBytes(16)
}
