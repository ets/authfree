import { app } from 'electron'
import { promises as fs } from 'fs'
import { dirname, join } from 'path'

/** Absolute paths for authfree's on-disk state, all under Electron's userData dir. */
export function paths(): { vault: string; masterKey: string; settings: string } {
  const base = app.getPath('userData')
  return {
    vault: join(base, 'vault.enc'),
    masterKey: join(base, 'masterkey.bin'),
    settings: join(base, 'settings.json')
  }
}

export async function exists(path: string): Promise<boolean> {
  try {
    await fs.access(path)
    return true
  } catch {
    return false
  }
}

export async function readFileOrNull(path: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(path)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw err
  }
}

/** Write atomically: write to a temp file in the same dir, then rename over the target. */
export async function writeFileAtomic(path: string, data: Buffer | string): Promise<void> {
  await fs.mkdir(dirname(path), { recursive: true })
  const tmp = `${path}.tmp`
  await fs.writeFile(tmp, data, { mode: 0o600 })
  await fs.rename(tmp, path)
}
