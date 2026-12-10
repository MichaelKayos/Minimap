/** Der Ordner der Aufzeichnungen wächst nicht ohne Ende: Die ältesten fallen weg. */
import { readdir, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'

/** So heißt eine Aufzeichnung: die Startzeit, `:` durch `-` ersetzt. Anderes bleibt unberührt. */
const RECORDING_NAME = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z$/

export async function pruneRecordings(folder: string, keep: number): Promise<void> {
  const entries = await readdir(folder, { withFileTypes: true }).catch(() => [])
  const recordings = entries
    .filter((entry) => entry.isDirectory() && RECORDING_NAME.test(entry.name))
    .map((entry) => entry.name)
    // Die Namen sortieren wie die Zeit.
    .sort()
    .reverse()
  for (const name of recordings.slice(keep)) {
    await rm(join(folder, name), { recursive: true, force: true })
  }
}

/** Die Unterordner von Crashpad, in denen Berichte liegen: ohne Hochladen bleiben sie in `pending`. */
const CRASH_REPORT_FOLDERS = ['pending', 'completed']

/**
 * Absturzberichte sind `<Kennung>.dmp` mit einer `<Kennung>.meta` daneben. Je
 * Unterordner bleiben die `keep` neuesten (nach Änderungszeit); der Rest fällt
 * samt `.meta` weg. Anderes im Ordner bleibt unberührt.
 */
export async function pruneCrashReports(crashFolder: string, keep: number): Promise<void> {
  for (const sub of CRASH_REPORT_FOLDERS) {
    const folder = join(crashFolder, sub)
    const entries = await readdir(folder, { withFileTypes: true }).catch(() => [])
    const dumps = await Promise.all(
      entries
        .filter((entry) => entry.isFile() && entry.name.endsWith('.dmp'))
        .map(async (entry) => ({
          id: entry.name.slice(0, -'.dmp'.length),
          modified: (await stat(join(folder, entry.name)).catch(() => undefined))?.mtimeMs ?? 0
        }))
    )
    dumps.sort((a, b) => b.modified - a.modified)
    for (const { id } of dumps.slice(keep)) {
      await rm(join(folder, `${id}.dmp`), { force: true })
      await rm(join(folder, `${id}.meta`), { force: true })
    }
  }
}
