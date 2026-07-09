import { describe, expect, it } from 'vitest'
import type { Account } from '../src/shared/types'
import { generateCode, parseAccountInput, secondsRemaining } from '../src/main/totp'

// RFC 6238 Appendix B seed for SHA1: ASCII "12345678901234567890".
const RFC_SHA1_SECRET_BASE32 = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'

function rfcAccount(): Account {
  return {
    id: 'rfc',
    issuer: 'RFC6238',
    label: 'test',
    secret: RFC_SHA1_SECRET_BASE32,
    algorithm: 'SHA1',
    digits: 8,
    period: 30
  }
}

describe('generateCode — RFC 6238 test vectors (SHA1, 8 digits)', () => {
  // [unix time in seconds, expected 8-digit TOTP]
  const vectors: Array<[number, string]> = [
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130']
  ]

  const account = rfcAccount()
  for (const [t, expected] of vectors) {
    it(`t=${t} → ${expected}`, () => {
      expect(generateCode(account, t * 1000)).toBe(expected)
    })
  }
})

describe('parseAccountInput', () => {
  it('parses an otpauth:// URI', () => {
    const uri =
      'otpauth://totp/Example:alice@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Example&period=30&digits=6'
    const acc = parseAccountInput({ kind: 'uri', uri })
    expect(acc.issuer).toBe('Example')
    expect(acc.secret).toBe('JBSWY3DPEHPK3PXP')
    expect(acc.digits).toBe(6)
    expect(acc.period).toBe(30)
  })

  it('rejects a non-otpauth string', () => {
    expect(() => parseAccountInput({ kind: 'uri', uri: 'https://example.com' })).toThrow()
  })

  it('builds from manual fields with defaults', () => {
    const acc = parseAccountInput({
      kind: 'fields',
      issuer: 'GitHub',
      label: 'me',
      secret: 'jbsw y3dp ehpk 3pxp'
    })
    expect(acc.issuer).toBe('GitHub')
    expect(acc.secret).toBe('JBSWY3DPEHPK3PXP')
    expect(acc.digits).toBe(6)
    expect(acc.period).toBe(30)
    expect(acc.algorithm).toBe('SHA1')
  })

  it('rejects an invalid base32 secret', () => {
    expect(() =>
      parseAccountInput({ kind: 'fields', issuer: 'X', label: '', secret: 'not-base32!!!' })
    ).toThrow()
  })
})

describe('secondsRemaining', () => {
  it('counts down within a 30s period', () => {
    expect(secondsRemaining(30, 0)).toBe(30)
    expect(secondsRemaining(30, 1000)).toBe(29)
    expect(secondsRemaining(30, 29000)).toBe(1)
    expect(secondsRemaining(30, 30000)).toBe(30)
  })
})
