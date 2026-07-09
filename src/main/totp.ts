import * as OTPAuth from 'otpauth'
import type { Account, AddAccountInput, OtpAlgorithm } from '@shared/types'

const ALGORITHMS: OtpAlgorithm[] = ['SHA1', 'SHA256', 'SHA512']

function normalizeAlgorithm(algo: string | undefined): OtpAlgorithm {
  const upper = (algo ?? 'SHA1').toUpperCase() as OtpAlgorithm
  return ALGORITHMS.includes(upper) ? upper : 'SHA1'
}

/** Validate a base32 secret by attempting to decode it. Throws on invalid input. */
function assertValidSecret(secret: string): string {
  const cleaned = secret.replace(/\s+/g, '').toUpperCase()
  if (cleaned.length === 0) throw new Error('Secret is empty')
  // OTPAuth.Secret.fromBase32 throws if the secret contains non-base32 characters.
  OTPAuth.Secret.fromBase32(cleaned)
  return cleaned
}

function buildTotp(account: Account): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: account.issuer,
    label: account.label,
    algorithm: account.algorithm,
    digits: account.digits,
    period: account.period,
    secret: OTPAuth.Secret.fromBase32(account.secret)
  })
}

/**
 * Build a normalized Account (minus id) from either an otpauth:// URI or explicit fields.
 * Throws with a user-facing message on invalid input.
 */
export function parseAccountInput(input: AddAccountInput): Omit<Account, 'id'> {
  if (input.kind === 'uri') {
    let parsed: OTPAuth.TOTP | OTPAuth.HOTP
    try {
      parsed = OTPAuth.URI.parse(input.uri.trim())
    } catch {
      throw new Error('Not a valid otpauth:// URI')
    }
    if (!(parsed instanceof OTPAuth.TOTP)) {
      throw new Error('Only time-based (TOTP) accounts are supported')
    }
    return {
      issuer: parsed.issuer || 'Unknown',
      label: parsed.label || parsed.issuer || 'Account',
      secret: parsed.secret.base32,
      algorithm: normalizeAlgorithm(parsed.algorithm),
      digits: parsed.digits,
      period: parsed.period
    }
  }

  const issuer = input.issuer.trim()
  const label = input.label.trim()
  if (!issuer && !label) throw new Error('Provide an issuer or a label')
  return {
    issuer: issuer || label,
    label: label || issuer,
    secret: assertValidSecret(input.secret),
    algorithm: normalizeAlgorithm(input.algorithm),
    digits: input.digits && input.digits > 0 ? input.digits : 6,
    period: input.period && input.period > 0 ? input.period : 30
  }
}

/** Current TOTP code for an account at the given time (ms since epoch, defaults to now). */
export function generateCode(account: Account, atMs: number = Date.now()): string {
  return buildTotp(account).generate({ timestamp: atMs })
}

/** Seconds remaining in the current period at the given time. */
export function secondsRemaining(period: number, atMs: number = Date.now()): number {
  const seconds = Math.floor(atMs / 1000)
  return period - (seconds % period)
}
