import { describe, expect, it } from 'vitest'
import type { Account } from '../src/shared/types'
import { parseBackup, serializeBackup } from '../src/main/backup'

const accounts: Account[] = [
  {
    id: '1',
    issuer: 'GitHub',
    label: 'me@example.com',
    secret: 'JBSWY3DPEHPK3PXP',
    algorithm: 'SHA1',
    digits: 6,
    period: 30
  },
  {
    id: '2',
    issuer: 'AWS',
    label: 'root',
    secret: 'GEZDGNBVGY3TQOJQ',
    algorithm: 'SHA256',
    digits: 8,
    period: 30
  }
]

describe('backup serialize/parse', () => {
  it('round-trips accounts with the correct passphrase', () => {
    const blob = serializeBackup(accounts, 'correct horse battery staple')
    const parsed = parseBackup(blob, 'correct horse battery staple')
    expect(parsed).toEqual(accounts)
  })

  it('fails with the wrong passphrase', () => {
    const blob = serializeBackup(accounts, 'right')
    expect(() => parseBackup(blob, 'wrong')).toThrow(/passphrase|corrupt/i)
  })

  it('rejects a non-backup file', () => {
    expect(() => parseBackup('{"hello":"world"}', 'x')).toThrow(/authfree backup/i)
  })

  it('requires a passphrase to export', () => {
    expect(() => serializeBackup(accounts, '')).toThrow()
  })
})
