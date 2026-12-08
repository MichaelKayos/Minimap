/** Einträge des Explorers löschen (dateien/24): in den Papierkorb, nur auf Wunsch endgültig. */
import { randomBytes } from 'node:crypto'
import { lstat, realpath, rename, rm, rmdir, unlink } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { DeleteOutcome } from '../../shared/explorer-delete'
import { isInside } from '../folders'
import { resolveEntry } from './entries'

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Was das Löschen vom System braucht; in Tests ersetzt. */
export interface DeleteOps {
  /** `shell.trashItem`: verschiebt den Eintrag selbst, bei einem Verweis den Verweis. */
  trash(path: string): Promise<void>
  /** Endgültig löschen, ohne einem Verweis zu folgen. */
  remove(path: string): Promise<void>
  /** Warum sich der Eintrag nicht bewegen lässt, oder `undefined`, wenn doch. Ohne Angabe `probeMove`. */
  probe?(path: string): Promise<string | undefined>
}

/**
 * Lässt sich der Eintrag bewegen? Benennt ihn kurz um und zurück. Die Fehler von
 * `shell.trashItem` sagen das nicht: Unter Windows heißt eine gesperrte Datei nur
 * „Operation was aborted“. Das Umbenennen meldet EBUSY, EPERM oder EACCES.
 */
export async function probeMove(path: string): Promise<string | undefined> {
  const probe = join(dirname(path), `.${basename(path)}.minimap-${randomBytes(6).toString('hex')}.probe`)
  try {
    await rename(path, probe)
  } catch (error) {
    return reasonOf(error)
  }
  try {
    await rename(probe, path)
    return undefined
  } catch (error) {
    return `${reasonOf(error)} (${basename(probe)})`
  }
}

/** Endgültig löschen. Ein Verweis (auch eine Junction unter Windows) geht nur als Verweis. */
export async function removeEntry(path: string): Promise<void> {
  const info = await lstat(path)
  if (!info.isSymbolicLink()) {
    // `rm` folgt Verweisen im Ordner nicht, es löscht nur sie selbst.
    await rm(path, { recursive: true, force: false })
    return
  }
  try {
    await unlink(path)
  } catch (error) {
    // Eine Junction oder ein Verweis auf einen Ordner unter Windows: `rmdir` löscht
    // nur den Verweis, nie den Inhalt des Ziels. Anderswo scheitert es, dann zählt der erste Fehler.
    await rmdir(path).catch(() => {
      throw error
    })
  }
}

/**
 * Gesperrt oder keine Rechte: Daran ändert auch endgültiges Löschen nichts. Sagt es
 * die Meldung nicht, prüft `probe`. Erst was sich bewegen lässt und trotzdem nicht in
 * den Papierkorb ging, zählt als „kein Papierkorb“; dann fragt die Oberfläche eigens.
 */
const BLOCKED =
  /\b(EACCES|EPERM|EBUSY|ENOTEMPTY|EROFS)\b|access is denied|zugriff verweigert|permission|berechtigung|being used by another process|von einem anderen prozess verwendet|in use|locked|gesperrt|read-only|schreibgeschützt|not permitted/i

const exists = (path: string): Promise<boolean> => lstat(path).then(() => true, () => false)

/**
 * Ist der Eintrag die Umgebung selbst, etwa als `../UMGEBUNG` unter Windows oder
 * macOS, wo Groß- und Kleinschreibung nicht zählt? Ein Verweis auf sie ist nur ein Verweis.
 */
async function isEnvironment(environmentPath: string, path: string): Promise<boolean> {
  if ((await lstat(path)).isSymbolicLink()) return false
  return (await realpath(path)) === (await realpath(environmentPath))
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
  const full = join(environmentPath, entry)
  if (entry === '' || full === join(environmentPath) || !isInside(environmentPath, full)) {
    return { path: entry, result: 'refused' }
  }
  const found = await resolveEntry(environmentPath, entry)
  // Fehlt er, war er schon weg. Sonst lag er über einen Verweis außerhalb.
  if (!found) return { path: entry, result: (await exists(full)) ? 'refused' : 'gone' }
  if (await isEnvironment(environmentPath, found.path).catch(() => true)) return { path: entry, result: 'refused' }
  try {
    await (permanent ? ops.remove(found.path) : ops.trash(found.path))
    return { path: entry, result: 'deleted' }
  } catch (error) {
    return failedOutcome(entry, found.path, reasonOf(error), permanent, ops)
  }
}

/** Was ein gescheitertes Löschen heißt: doch fort, gesperrt oder „kein Papierkorb“. */
async function failedOutcome(
  entry: string,
  path: string,
  reason: string,
  permanent: boolean,
  ops: DeleteOps
): Promise<DeleteOutcome> {
  // Manches System meldet einen Fehler, obwohl der Eintrag schon fort ist.
  if (!(await exists(path))) return { path: entry, result: 'deleted' }
  if (permanent || BLOCKED.test(reason)) return { path: entry, result: 'failed', reason }
  const blocked = await (ops.probe ?? probeMove)(path)
  if (blocked !== undefined) return { path: entry, result: 'failed', reason: blocked }
  return { path: entry, result: 'no-trash', reason }
}
