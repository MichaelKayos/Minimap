/**
 * Was Lesen und Schreiben im Board teilen: das eine Ergebnis eines Schreibens
 * (`writeOutcome`) und die Warteschlange für die Vergabe von Nummern. Ändern
 * und Anlegen einer Datei geht über `update` des Datei-Ports (technik/166);
 * dort laufen Aufrufe auf denselben Eintrag nacheinander.
 */
import { join } from 'node:path'
import { fileProblem, type FileProblem } from '../../shared/file-problem'
import type { ReadWorkflow } from './read'
import type { EnvironmentFiles, FileReason, Refused, TextVersion, UpdateResult } from '../ports/environment-files'

/** Welche Gründe des Datei-Ports beim Schreiben ein eigenes Ergebnis haben; die übrigen sind `failed`. */
const WRITE_OUTCOMES: Partial<Record<FileReason, 'refused' | 'exists' | 'changed'>> = {
  outside: 'refused',
  exists: 'exists',
  changed: 'changed'
}

/**
 * Das Ergebnis eines Schreibens im Board, für jede Datei gleich: `saved` mit
 * dem Stand danach; `changed`: nicht mehr der erwartete Stand; `exists`: beim
 * Anlegen gab es sie schon; `refused`: außerhalb der Umgebung; sonst `failed`
 * mit Grund und Eintrag. Jeder Schreiber macht daraus sein Ergebnis im Vertrag.
 */
export type WriteOutcome =
  | ({ kind: 'saved' } & TextVersion)
  | { kind: 'refused' | 'exists' | 'changed' }
  | ({ kind: 'failed' } & FileProblem)

/** Der eine Übersetzer aus `FileReason` für die Schreiber im Board (Ticket, Spezifikation, Konfiguration, Vorlagen, Canvas). */
export function writeOutcome(result: UpdateResult | Refused, entry: string): WriteOutcome {
  if (!('reason' in result)) return { kind: 'saved', text: result.text, version: result.version }
  const kind = WRITE_OUTCOMES[result.reason]
  return kind ? { kind } : { kind: 'failed', ...fileProblem(result.reason, entry) }
}

/** Führt `run` erst aus, wenn alles vorher für `key` Begonnene fertig ist (`createSerially`). */
type Serially = <T>(key: string, run: () => Promise<T>) => Promise<T>

/**
 * Was das Board zwischen zwei Aufrufen hält: das Gedächtnis des Lesens und die Warteschlange der Nummern. Der
 * Zusammenbau baut es einmal (`createBoard`); die Schreiber bekommen es als erstes Argument (technik/170).
 */
export interface BoardState {
  readWorkflow: ReadWorkflow
  serially: Serially
}

/**
 * Die Warteschlange: Sie führt `run` erst aus, wenn alles vorher für `key` Begonnene fertig ist. Nur
 * für die Vergabe von Nummern: Alle Fenster legen über diesen Prozess an, und
 * zwei gleichzeitig angelegte Tickets bekommen verschiedene Nummern.
 */
export function createSerially(): Serially {
  const queues = new Map<string, Promise<unknown>>()
  return function serially<T>(key: string, run: () => Promise<T>): Promise<T> {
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

/**
 * Welche der Pfade es in der Umgebung gibt, auch über einen Verweis nach
 * innen; die Umgebung selbst zählt nicht (Verweise in einem Ticket).
 */
export async function existingEntries(
  files: EnvironmentFiles,
  environmentPath: string,
  paths: readonly string[]
): Promise<Record<string, boolean>> {
  const entries = await Promise.all(
    paths.map(async (path) => {
      const inside = await checkReference(files, environmentPath, path)
      const found = inside === undefined || inside === '' ? undefined : await files.kind(environmentPath, inside)
      return [path, typeof found === 'string'] as const
    })
  )
  return Object.fromEntries(entries)
}

/** Die Namen in einem Ordner der Umgebung, oder warum es sie nicht gibt. */
export async function namesIn(
  files: EnvironmentFiles,
  environmentPath: string,
  folder: string
): Promise<string[] | Refused> {
  const entries = await files.list(environmentPath, folder)
  return Array.isArray(entries) ? entries.map(({ name }) => name) : entries
}
