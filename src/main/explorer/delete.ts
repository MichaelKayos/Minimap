/** Einträge des Explorers löschen (dateien/24): in den Papierkorb, nur auf Wunsch endgültig. */
import { lstat, rm, rmdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import type { DeleteOutcome } from '../../shared/explorer-delete'
import { isInside } from '../folders'
import { resolveEntry } from './entries'

/** Was das Löschen vom System braucht; in Tests ersetzt. */
export interface DeleteOps {
  /** `shell.trashItem`: verschiebt den Eintrag selbst, bei einem Verweis den Verweis. */
  trash(path: string): Promise<void>
  /** Endgültig löschen, ohne einem Verweis zu folgen. */
  remove(path: string): Promise<void>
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
 * Gesperrt oder keine Rechte: Daran ändert auch endgültiges Löschen nichts. Alles
 * andere zählt als „kein Papierkorb“. Dann fragt die Oberfläche eigens, bevor sie
 * endgültig löscht; ein Irrtum kostet also nur eine Rückfrage, nie Daten.
 */
const BLOCKED =
  /\b(EACCES|EPERM|EBUSY|ENOTEMPTY|EROFS)\b|access is denied|zugriff verweigert|permission|berechtigung|being used by another process|von einem anderen prozess verwendet|in use|locked|gesperrt|read-only|schreibgeschützt|not permitted/i

const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))

const exists = (path: string): Promise<boolean> => lstat(path).then(() => true, () => false)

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
  for (const entry of paths) {
    const full = join(environmentPath, entry)
    if (entry === '' || full === join(environmentPath) || !isInside(environmentPath, full)) {
      outcomes.push({ path: entry, result: 'refused' })
      continue
    }
    const found = await resolveEntry(environmentPath, entry)
    if (!found) {
      // Fehlt er, war er schon weg. Sonst lag er über einen Verweis außerhalb.
      outcomes.push({ path: entry, result: (await exists(full)) ? 'refused' : 'gone' })
      continue
    }
    try {
      await (permanent ? ops.remove(found.path) : ops.trash(found.path))
      outcomes.push({ path: entry, result: 'deleted' })
    } catch (error) {
      const reason = reasonOf(error)
      // Manches System meldet einen Fehler, obwohl der Eintrag schon fort ist.
      if (!(await exists(found.path))) outcomes.push({ path: entry, result: 'deleted' })
      else if (permanent || BLOCKED.test(reason)) outcomes.push({ path: entry, result: 'failed', reason })
      else outcomes.push({ path: entry, result: 'no-trash', reason })
    }
  }
  return outcomes
}
