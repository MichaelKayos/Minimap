/**
 * Löschen im Explorer (dateien/24): was aus einer Auswahl gelöscht wird und wohin
 * der Fokus danach geht. Pfade wie im Baum, relativ zur Umgebung, mit `/`.
 */

/** Was das Löschen eines Eintrags ergab. */
export type DeleteOutcome =
  | { path: string; result: 'deleted' }
  /** Es gab ihn schon nicht mehr. */
  | { path: string; result: 'gone' }
  /** Die Umgebung selbst oder etwas außerhalb: nie gelöscht. */
  | { path: string; result: 'refused' }
  /** Kein Papierkorb: endgültig löschen nur nach eigener Rückfrage. */
  | { path: string; result: 'no-trash'; reason: string }
  | { path: string; result: 'failed'; reason: string }

/** `path` ist `folder` oder liegt darin. */
export function isWithin(path: string, folder: string): boolean {
  return path === folder || path.startsWith(`${folder}/`)
}

/**
 * Die Einträge, die wirklich gelöscht werden: ohne doppelte, ohne die Umgebung
 * selbst und ohne solche in einem ebenfalls gewählten Ordner. Die Reihenfolge bleibt.
 */
export function collapseSelection(paths: readonly string[]): string[] {
  const unique = [...new Set(paths)].filter((path) => path !== '')
  return unique.filter((path) => !unique.some((other) => other !== path && isWithin(path, other)))
}

/** Diese Pfade gehen mit dem Löschen von `targets` verloren. */
export function affectedBy(paths: readonly string[], targets: readonly string[]): string[] {
  return paths.filter((path) => targets.some((target) => isWithin(path, target)))
}

/** Ordner an der Wurzel, deren Löschen eine eigene Warnung bekommt. */
const SENSITIVE_FOLDERS = ['.git', '.minimap'] as const
type SensitiveFolder = (typeof SENSITIVE_FOLDERS)[number]

export function sensitiveIn(targets: readonly string[]): SensitiveFolder[] {
  return SENSITIVE_FOLDERS.filter((folder) => targets.includes(folder))
}

/** So viele Namen nennt die Rückfrage, danach nur noch die Anzahl. */
const NAMED_IN_QUESTION = 5

/** Die ersten Einträge und wie viele danach noch kommen. */
export function listed(paths: readonly string[], limit = NAMED_IN_QUESTION): { shown: string[]; more: number } {
  const shown = paths.slice(0, limit)
  return { shown, more: paths.length - shown.length }
}

/**
 * Der Eintrag, der nach dem Löschen den Fokus bekommt: der erste danach, der
 * bleibt, sonst der letzte davor. `rows` sind die Pfade des Baums in seiner Reihenfolge.
 */
export function nextFocus(rows: readonly string[], deleted: readonly string[]): string | undefined {
  const gone = (path: string): boolean => deleted.some((target) => isWithin(path, target))
  const last = rows.findLastIndex(gone)
  if (last < 0) return undefined
  const after = rows.slice(last + 1).find((path) => !gone(path))
  return after ?? rows.slice(0, last).findLast((path) => !gone(path))
}

/** Die Zeilen von `anchor` bis `target`, beide eingeschlossen, in der Reihenfolge des Baums. */
export function rangeOf(rows: readonly string[], anchor: string, target: string): string[] {
  const from = rows.indexOf(anchor)
  const to = rows.indexOf(target)
  if (to < 0) return []
  if (from < 0) return [target]
  return rows.slice(Math.min(from, to), Math.max(from, to) + 1)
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

/** Sagt die Meldung des Papierkorbs, dass der Eintrag gesperrt ist oder die Rechte fehlen? */
export const isBlockedReason = (reason: string): boolean => BLOCKED.test(reason)
