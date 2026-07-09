import type { Settings } from '@shared/types'
import { paths, readFileOrNull, writeFileAtomic } from './storage'

const DEFAULTS: Settings = {
  clipboardClearSeconds: 20,
  theme: 'system'
}

let cache: Settings | null = null

export async function getSettings(): Promise<Settings> {
  if (cache) return { ...cache }
  const buf = await readFileOrNull(paths().settings)
  cache = buf ? { ...DEFAULTS, ...(JSON.parse(buf.toString('utf8')) as Partial<Settings>) } : { ...DEFAULTS }
  return { ...cache }
}

export async function setSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings()
  cache = { ...current, ...patch }
  await writeFileAtomic(paths().settings, JSON.stringify(cache, null, 2))
  return { ...cache }
}
