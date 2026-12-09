/** Einträge des Explorers löschen (dateien/24): in den Papierkorb, nur auf Wunsch endgültig. */
import type { DeleteOutcome } from '../../shared/explorer-delete'
import { environmentFiles } from '../adapters/node-files/text-files'
import type { EnvironmentFiles, Refused } from '../ports/environment-files'

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Was der Datei-Port zum Löschen beiträgt. */
type DeleteFiles = Pick<EnvironmentFiles, 'resolve' | 'remove' | 'probeMove' | 'kind'>

/** Was das Löschen braucht; in Tests ersetzt. */
export interface DeleteOps {
  /** `ShellHost.trash`: verschiebt den Eintrag selbst, bei einem Verweis den Verweis. */
  trash(path: string): Promise<void>
  /** Endgültig löschen und prüfen, ob sich ein Eintrag bewegen lässt. Ohne Angabe der Datei-Port. */
  files?: DeleteFiles
}

/**
 * Gesperrt oder keine Rechte, nach der Meldung des Papierkorbs (Text des
 * Systems, keine Codes): Daran ändert auch endgültiges Löschen nichts. Sagt es
 * die Meldung nicht, prüft `probeMove` des Ports. Erst was sich bewegen lässt
 * und trotzdem nicht in den Papierkorb ging, zählt als „kein Papierkorb“; dann
 * fragt die Oberfläche eigens.
 */
const BLOCKED =
  /access is denied|zugriff verweigert|permission|berechtigung|being used by another process|von einem anderen prozess verwendet|in use|locked|gesperrt|read-only|schreibgeschützt|not permitted/i

/** Der Grund für die Oberfläche: `<Grund>: <Eintrag>`, wie beim Board (technik/109). */
const reasonText = (refused: Refused & { leftAs?: string | undefined }, entry: string): string =>
  `${refused.reason}: ${entry}${refused.leftAs === undefined ? '' : ` (${refused.leftAs})`}`

/** Ist der Eintrag fort? Ein Verweis zählt als er selbst. */
const isGone = async (files: DeleteFiles, environmentPath: string, entry: string): Promise<boolean> => {
  const found = await files.kind(environmentPath, entry, { follow: false })
  return typeof found === 'object' && found.reason === 'missing'
}

/**
 * Löscht die Einträge, je für sich: Scheitert einer, gehen die anderen trotzdem.
 * Jeder Pfad wird neu geprüft; die Umgebung selbst und alles außerhalb, auch über
 * einen Verweis im Pfad, bleibt. `permanent`: ohne Papierkorb, erst nach der Rückfrage dazu.
 */
export async function deleteEntries(
  environmentPath: string,
  paths: readonly string[],
  permanent: boolean,
  ops: DeleteOps
): Promise<DeleteOutcome[]> {
  const outcomes: DeleteOutcome[] = []
  for (const entry of paths) outcomes.push(await deleteEntry(environmentPath, entry, permanent, ops))
  return outcomes
}

/** Löscht einen Eintrag, nachdem sein Pfad neu geprüft ist. */
async function deleteEntry(
  environmentPath: string,
  entry: string,
  permanent: boolean,
  ops: DeleteOps
): Promise<DeleteOutcome> {
  const files = ops.files ?? environmentFiles
  // Auch die Umgebung selbst, auch unter anderem Namen (etwa `../UMGEBUNG` unter
  // Windows oder macOS), lehnt `resolve` ab; ein Verweis auf sie ist nur ein Verweis.
  const found = await files.resolve(environmentPath, entry)
  if (found.kind === 'outside') return { path: entry, result: 'refused' }
  // Fehlt er oder sein Ordner, war er schon weg.
  if (found.kind !== 'entry' && found.kind !== 'link') return { path: entry, result: 'gone' }
  if (permanent) {
    const removed = await files.remove(environmentPath, entry, { recursive: true })
    if (removed === 'removed' || (await isGone(files, environmentPath, entry))) return { path: entry, result: 'deleted' }
    return { path: entry, result: 'failed', reason: reasonText(removed, entry) }
  }
  try {
    await ops.trash(found.path)
    return { path: entry, result: 'deleted' }
  } catch (error) {
    return notTrashed(files, environmentPath, entry, messageOf(error))
  }
}

/** Was es heißt, dass der Papierkorb scheiterte: doch fort, gesperrt oder „kein Papierkorb“. */
async function notTrashed(files: DeleteFiles, environmentPath: string, entry: string, reason: string): Promise<DeleteOutcome> {
  // Manches System meldet einen Fehler, obwohl der Eintrag schon fort ist.
  if (await isGone(files, environmentPath, entry)) return { path: entry, result: 'deleted' }
  if (BLOCKED.test(reason)) return { path: entry, result: 'failed', reason }
  const probe = await files.probeMove(environmentPath, entry)
  if (probe !== 'movable') return { path: entry, result: 'failed', reason: reasonText(probe, entry) }
  return { path: entry, result: 'no-trash', reason }
}
