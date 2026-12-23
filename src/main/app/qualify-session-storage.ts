import { lstat, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createSqliteStorage } from '../adapters/sqlite'
import { sqliteMigration } from '../adapters/sqlite/profile'
import { migrateProfile } from './session-migration'

/** Nur ein ausdrücklich benanntes, isoliertes Prüfprofil unmittelbar im Temp-Ordner. */
export async function qualifyStorage(name: string | undefined) {
  if (!name || !/^minimap-qualification-[a-zA-Z0-9]{6,64}$/.test(name)) return 2
  const root = join(tmpdir(), name)
  if (!(await lstat(root)).isDirectory()) return 2
  const manifest = join(root, 'claude-evidence.json')
  if (!(await lstat(manifest)).isFile()) return 2
  const claude: unknown = JSON.parse(await readFile(manifest, 'utf8'))
  const outcome = await migrateProfile(sqliteMigration(root, createSqliteStorage), { claude })
  if ('reason' in outcome) {
    process.stderr.write('session-migration: ' + outcome.reason + '\n')
    return 1
  }
  return 0
}
