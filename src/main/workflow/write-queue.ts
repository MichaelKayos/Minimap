/**
 * Die Warteschlange des Schreibens im Board und was Lesen und Schreiben dort
 * teilen: Alle Fenster schreiben über diesen Prozess, je Eintrag nacheinander.
 */
import { join } from 'node:path'
import type { EnvironmentFiles, FileReason, Refused, TextVersion } from '../ports/environment-files'

/** Die Meldung zu einem Grund des Datei-Ports: der Grund und der Eintrag, nie eine Meldung des Systems. */
export const reasonText = (reason: FileReason, entry: string): string => `${reason}: ${entry}`

/** Welche Gründe beim Schreiben einer Datei der App ein eigenes Ergebnis haben; die übrigen sind `failed`. */
const WRITE_OUTCOMES: Partial<Record<FileReason, 'refused' | 'exists' | 'changed'>> = {
  outside: 'refused',
  exists: 'exists',
  changed: 'changed'
}

/** Das Ergebnis eines Schreibens zu einem Grund des Datei-Ports (Konfiguration und Vorlagen). */
export function writeOutcome(
  reason: FileReason,
  entry: string
): { kind: 'refused' | 'exists' | 'changed' } | { kind: 'failed'; message: string } {
  const kind = WRITE_OUTCOMES[reason]
  return kind ? { kind } : { kind: 'failed', message: reasonText(reason, entry) }
}

const queues = new Map<string, Promise<unknown>>()

/**
 * Führt `run` erst aus, wenn alles vorher für `key` Begonnene fertig ist. Alle
 * Fenster schreiben über diesen Prozess: So liegt zwischen Vergleich und
 * Ersetzen kein zweiter Schreibvorgang der App, und zwei gleichzeitig
 * angelegte Tickets bekommen verschiedene Nummern.
 */
export function serially<T>(key: string, run: () => Promise<T>): Promise<T> {
  const result = (queues.get(key) ?? Promise.resolve()).then(run, run)
  const tail = result.then(
    () => undefined,
    () => undefined
  )
  queues.set(key, tail)
  void tail.then(() => {
    if (queues.get(key) === tail) queues.delete(key)
  })
  return result
}

/** Der Schlüssel für `serially`: ein Eintrag einer Umgebung. */
export const queueKey = (environmentPath: string, entry: string): string => join(environmentPath, ...entry.split('/'))

/** Der Text eines Eintrags mit seiner Version; `undefined`, wenn er sich nicht als Text lesen lässt. */
export async function readEntry(
  files: EnvironmentFiles,
  environmentPath: string,
  entry: string
): Promise<TextVersion | undefined> {
  const read = await files.readText(environmentPath, entry)
  return 'text' in read ? read : undefined
}

/**
 * Prüft eine Referenz: ein relativer Pfad, der auch nach dem Auflösen von
 * Verweisen in der Umgebung liegt. Fehlen darf die Datei. Siehe
 * `EnvironmentFiles.checkReference`.
 */
export const checkReference = (
  files: EnvironmentFiles,
  environmentPath: string,
  path: string
): Promise<string | undefined> => files.checkReference(environmentPath, path)

/** Die Namen in einem Ordner der Umgebung, oder warum es sie nicht gibt. */
export async function namesIn(
  files: EnvironmentFiles,
  environmentPath: string,
  folder: string
): Promise<string[] | Refused> {
  const entries = await files.list(environmentPath, folder)
  return Array.isArray(entries) ? entries.map(({ name }) => name) : entries
}
