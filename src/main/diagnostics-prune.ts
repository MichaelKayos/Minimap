/** Der Ordner der Aufzeichnungen wächst nicht ohne Ende: Die ältesten fallen weg. */
import { readdir, rm } from 'node:fs/promises'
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
