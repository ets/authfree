import { existsSync, mkdirSync, rmSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Account } from '../src/shared/types'

const TEST_DIR = join(tmpdir(), 'authfree-vault-test')

// Stub Electron's app/safeStorage so vault.ts runs under Node in tests.
// The fake safeStorage is reversible so we can exercise the keychain-wrap path.
vi.mock('electron', () => ({
  app: { getPath: () => TEST_DIR },
  safeStorage: {
    isEncryptionAvailable: () => true,
    encryptString: (s: string) => Buffer.from('SAFE:' + s, 'utf8'),
    decryptString: (b: Buffer) => Buffer.from(b).toString('utf8').replace(/^SAFE:/, '')
  }
}))

// Imported after the mock is registered.
import * as vault from '../src/main/vault'

const sampleAccount: Account = {
  id: 'a1',
  issuer: 'GitHub',
  label: 'me',
  secret: 'JBSWY3DPEHPK3PXP',
  algorithm: 'SHA1',
  digits: 6,
  period: 30
}

beforeEach(() => {
  if (existsSync(TEST_DIR)) rmSync(TEST_DIR, { recursive: true, force: true })
  mkdirSync(TEST_DIR, { recursive: true })
  vault.lock()
})

describe('vault — OS keychain mode (default)', () => {
  it('initializes on first unlock and persists accounts across lock/unlock', async () => {
    let status = await vault.getStatus()
    expect(status.initialized).toBe(false)

    await vault.unlock()
    status = await vault.getStatus()
    expect(status.initialized).toBe(true)
    expect(status.hasPassphrase).toBe(false)
    expect(status.locked).toBe(false)

    await vault.addAccount(sampleAccount)
    expect(vault.listAccounts()).toHaveLength(1)

    // Re-open from disk.
    vault.lock()
    expect((await vault.getStatus()).locked).toBe(true)
    await vault.unlock()
    expect(vault.listAccounts()[0].secret).toBe('JBSWY3DPEHPK3PXP')
  })

  it('merges imported accounts, skipping duplicate ids', async () => {
    await vault.unlock()
    await vault.addAccount(sampleAccount)
    const res = await vault.mergeAccounts([sampleAccount, { ...sampleAccount, id: 'a2' }])
    expect(res).toEqual({ imported: 1, skipped: 1 })
    expect(vault.listAccounts()).toHaveLength(2)
  })
})

describe('vault — master passphrase mode', () => {
  it('requires the passphrase to unlock after enabling it', async () => {
    await vault.unlock() // first run, keychain mode
    await vault.addAccount(sampleAccount)
    await vault.setPassphrase(null, 's3cret-pass')
    expect((await vault.getStatus()).hasPassphrase).toBe(true)

    vault.lock()
    await expect(vault.unlock()).rejects.toThrow(/passphrase/i)
    await expect(vault.unlock('wrong')).rejects.toThrow(/passphrase/i)

    await vault.unlock('s3cret-pass')
    expect(vault.listAccounts()).toHaveLength(1)
  })

  it('can disable the passphrase, returning to keychain mode', async () => {
    await vault.unlock()
    await vault.setPassphrase(null, 'pass1')
    vault.lock()
    await vault.unlock('pass1')
    await vault.setPassphrase('pass1', null)
    expect((await vault.getStatus()).hasPassphrase).toBe(false)
    vault.lock()
    await vault.unlock() // keychain mode again, no passphrase needed
    expect((await vault.getStatus()).locked).toBe(false)
  })
})
