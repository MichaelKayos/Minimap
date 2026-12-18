/** Einträge des Explorers löschen (dateien/24): in den Papierkorb, nur auf Wunsch endgültig. */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { DeleteOutcome } from '../../shared/explorer-delete'
import type { EnvironmentFiles, Refused } from '../ports/environment-files'
import type { Logger } from '../ports/logger'

/** Was der Datei-Port zum Löschen beiträgt. */
type DeleteFiles = Pick<EnvironmentFiles, 'resolve' | 'remove' | 'probeMove' | 'kind'>

/** Was das Löschen braucht; in Tests ersetzt. */
export interface DeleteOps {
  /** `ShellHost.trash`: verschiebt den Eintrag selbst, bei einem Verweis den Verweis. */
  trash(path: string): Promise<void>
  /** Endgültig löschen und prüfen, ob sich ein Eintrag bewegen lässt. */
  files: DeleteFiles
  /** Bekommt die Meldung, mit der der Papierkorb scheiterte; die Oberfläche sieht nur den Grund. */
  log: Pick<Logger, 'error'>
}

/** Gescheitert, mit dem Grund des Ports als Daten (reliability/09); die Oberfläche übersetzt ihn. */
const failed = (entry: EntryPath, refused: Refused & { leftAs?: string | undefined }): DeleteOutcome => ({
  path: entry,
  result: 'failed',
  reason: refused.reason,
  ...(refused.leftAs === undefined ? {} : { leftAs: refused.leftAs })
})

/** Ist der Eintrag fort? Ein Verweis zählt als er selbst. */
const isGone = async (files: DeleteFiles, environmentPath: AbsolutePath, entry: EntryPath): Promise<boolean> => {
  const found = await files.kind(environmentPath, entry, { follow: false })
  return typeof found === 'object' && found.reason === 'missing'
}

/**
 * Löscht die Einträge, je für sich: Scheitert einer, gehen die anderen trotzdem.
 * Jeder Pfad wird neu geprüft; die Umgebung selbst und alles außerhalb, auch über
 * einen Verweis im Pfad, bleibt. `permanent`: ohne Papierkorb, erst nach der Rückfrage dazu.
 */
export async function deleteEntries(
  environmentPath: AbsolutePath,
  paths: readonly EntryPath[],
  permanent: boolean,
  ops: DeleteOps
): Promise<DeleteOutcome[]> {
  const outcomes: DeleteOutcome[] = []
  for (const entry of paths) outcomes.push(await deleteEntry(environmentPath, entry, permanent, ops))
  return outcomes
}

/** Löscht einen Eintrag, nachdem sein Pfad neu geprüft ist. */
async function deleteEntry(
  environmentPath: AbsolutePath,
  entry: EntryPath,
  permanent: boolean,
  ops: DeleteOps
): Promise<DeleteOutcome> {
  const { files } = ops
  // Auch die Umgebung selbst, auch unter anderem Namen (etwa `../UMGEBUNG` unter
  // Windows oder macOS), lehnt `resolve` ab; ein Verweis auf sie ist nur ein Verweis.
  const found = await files.resolve(environmentPath, entry)
  if (found.kind === 'outside') return { path: entry, result: 'refused' }
  // Fehlt er oder sein Ordner, war er schon weg.
  if (found.kind !== 'entry' && found.kind !== 'link') return { path: entry, result: 'gone' }
  if (permanent) {
    const removed = await files.remove(environmentPath, entry, { recursive: true })
    if (removed === 'removed' || (await isGone(files, environmentPath, entry)))
      return { path: entry, result: 'deleted' }
    return failed(entry, removed)
  }
  try {
    await ops.trash(found.path)
    return { path: entry, result: 'deleted' }
  } catch (error) {
    ops.log.error(`In den Papierkorb: ${entry}`, error)
    return notTrashed(files, environmentPath, entry)
  }
}

/**
 * Was es heißt, dass der Papierkorb scheiterte: doch fort, gesperrt oder „kein
 * Papierkorb“. Die Meldung des Papierkorbs ist Text des Systems ohne Codes; den
 * Grund liefert `probeMove` des Ports. Erst was sich bewegen lässt und trotzdem
 * nicht in den Papierkorb ging, zählt als „kein Papierkorb“; dann fragt die
 * Oberfläche eigens.
 */
async function notTrashed(files: DeleteFiles, environmentPath: AbsolutePath, entry: EntryPath): Promise<DeleteOutcome> {
  // Manches System meldet einen Fehler, obwohl der Eintrag schon fort ist.
  if (await isGone(files, environmentPath, entry)) return { path: entry, result: 'deleted' }
  const probe = await files.probeMove(environmentPath, entry)
  if (probe !== 'movable') return failed(entry, probe)
  return { path: entry, result: 'no-trash' }
}
