/**
 * Was Lesen und Schreiben einer Datei der App ergeben: ein Wert oder ein Grund, nie eine Ausnahme
 * (daten-und-persistenz/03). Die Ports `AppData`, `StoredFile` und `ProfileDocument` teilen die Form.
 *
 * Fehlt, kaputt, neuer und nicht lesbar sind vier verschiedene Antworten: Nicht lesbar heißt nicht leer.
 */

/** Warum eine Datei nicht gilt: von einer neueren Fassung der App, kein gültiger Inhalt, oder das System lehnt ab. */
export type StoredFailure = 'unsupported-version' | 'corrupt' | 'io'

/** `value` ist nur `undefined`, wenn es die Datei nicht gibt. */
export type StoredRead = { ok: true; value: Record<string, unknown> | undefined } | { ok: false; reason: StoredFailure }

/** `ok` heißt geschrieben. `unchanged`: Die Änderung ergab nichts Neues; die Datei blieb, wie sie ist. */
export type StoredWrite = { ok: true } | { ok: false; reason: 'unchanged' | StoredFailure }

/**
 * Der Inhalt, wo eine kaputte Datei wie keine zählt: Das nächste Schreiben legt sie als `.corrupt-…` beiseite
 * und beginnt neu. Eine neuere oder nicht lesbare Datei bleibt ein Grund.
 */
export function usableContent(
  read: StoredRead
): { value: Record<string, unknown> | undefined; reason?: never } | { reason: 'unsupported-version' | 'io' } {
  if (read.ok) return { value: read.value }
  return read.reason === 'corrupt' ? { value: undefined } : { reason: read.reason }
}

/** Der Inhalt, wo ohne lesbare Datei einfach die Vorgabe gilt. */
export const contentOf = (read: StoredRead): Record<string, unknown> | undefined => (read.ok ? read.value : undefined)

/** Der Grund, wenn das Schreiben scheiterte; `unchanged` ist kein Scheitern. */
export const writeFailure = (write: StoredWrite): StoredFailure | undefined =>
  write.ok || write.reason === 'unchanged' ? undefined : write.reason
