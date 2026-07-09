import { describe, expect, it } from 'vitest'
import { deriveKey, newKey, newSalt, open, seal } from '../src/main/crypto'

describe('crypto seal/open (AES-256-GCM)', () => {
  it('round-trips a payload with the same key', () => {
    const key = newKey()
    const plaintext = Buffer.from('secret vault contents', 'utf8')
    const blob = seal(key, plaintext)
    expect(open(key, blob).toString('utf8')).toBe('secret vault contents')
  })

  it('fails to open with the wrong key', () => {
    const blob = seal(newKey(), Buffer.from('x'))
    expect(() => open(newKey(), blob)).toThrow()
  })

  it('fails to open tampered ciphertext', () => {
    const key = newKey()
    const blob = seal(key, Buffer.from('hello'))
    const tampered = { ...blob, ciphertext: Buffer.from('garbage').toString('base64') }
    expect(() => open(key, tampered)).toThrow()
  })
})

describe('deriveKey (scrypt)', () => {
  it('is deterministic for the same passphrase + salt', () => {
    const salt = newSalt()
    expect(deriveKey('hunter2', salt).equals(deriveKey('hunter2', salt))).toBe(true)
  })

  it('differs for a different passphrase', () => {
    const salt = newSalt()
    expect(deriveKey('a', salt).equals(deriveKey('b', salt))).toBe(false)
  })
})
