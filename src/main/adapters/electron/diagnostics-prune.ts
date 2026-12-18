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

/**
 * Die Unterordner von Crashpad, in denen Berichte liegen. Ohne Hochladen bleiben
 * sie in `pending`. Linux (gemessen, reliability/12): `pending/`, `completed/` mit
 * `<Kennung>.dmp` und `.meta`. macOS (aus der Crashpad-Doku, Beleg über die CI):
 * dieselben Ordner, `.dmp` ohne `.meta` (die Angaben stehen in erweiterten
 * Dateiattributen). Windows (aus der Doku, Beleg über die CI): `reports/` mit
 * `.dmp`; die Angaben aller Berichte stehen in der einen Datei `metadata` im
 * Ordner von Crashpad, sie bleibt immer stehen. `new/` (Bericht im Entstehen)
 * rührt das Aufräumen nie an. Eine Kopie steht in der E2E-Eigenschaft
 * `tests/e2e/eigenschaften/nach-einem-absturz.e2e.mjs`; sie ändert sich mit.
 */
const CRASH_REPORT_FOLDERS = ['pending', 'completed', 'reports']

/**
 * Absturzberichte sind `<Kennung>.dmp`, wo vorhanden mit einer `<Kennung>.meta`
 * daneben. Je Unterordner bleiben die `keep` neuesten (nach Änderungszeit); der
 * Rest fällt samt `.meta` weg. Anderes im Ordner bleibt unberührt.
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
