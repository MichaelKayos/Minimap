/**
 * Der Stand einer Datei der Aufrufe oder Prompttexte im Hauptprozess (cli-aufrufe/56): lesen, merken, melden und
 * schreiben, für `cli-calls.json` (`cli-calls/store.ts`) und `prompts.json` (`prompts/index.ts`) gleich.
 *
 * Gelesen wird erst, wenn jemand fragt, und dann einmal bis zum nächsten gelungenen Schreiben. Ist die Datei kaputt, von einer
 * neueren Fassung oder ein Teil ungültig, gelten dafür die Vorgaben, und das Protokoll sagt es einmal als
 * `<name>.invalid`, nie mit einem Wert. Ist sie nur gerade nicht lesbar, liest die nächste Frage erneut;
 * `<name>.read` steht einmal da, bis das Lesen wieder gelingt.
 *
 * Geschrieben wird in einem Zug über `StoredFile.update`, immer aus dem Inhalt der Datei und nie aus dem gemerkten
 * Stand: Zwei Änderungen verschiedener Teile bleiben beide. Läuft die Änderung nicht (neuere Fassung) oder scheitert
 * das Schreiben, ist das Ergebnis `unsaved`, und das Protokoll sagt es als `<name>.write`.
 */
import type { Refused } from '../../shared/file-problem'
import type { StoredFile } from '../ports/call-files'
import type { Logger } from '../ports/logger'
import { contentOf, writeFailure } from '../ports/stored-content'

export type Saved = { saved: true } | Refused<'unsaved'>
type Finding = object

interface StoredStateParts<T> {
  /** Der Anfang der Zeilen im Protokoll. */
  name: 'cli-calls' | 'prompts'
  file: StoredFile
  log: Pick<Logger, 'info' | 'warn'>
  /** Der Stand aus dem Inhalt (`undefined`: keine lesbare Datei, also die Vorgaben) und was darin nicht wirkt. */
  parse(content: unknown): { value: T; invalid: readonly Finding[] }
}

export interface StoredState<T> {
  /** Der gemerkte Stand; `undefined`, solange die Datei nicht lesbar ist. */
  read(): T | undefined
  write(change: (content: unknown) => Record<string, unknown>): Saved
}

export function createStoredState<T extends object>({ name, file, log, parse }: StoredStateParts<T>): StoredState<T> {
  let known: T | undefined
  let unreadable = false
  const reported = new Set<string>()

  function report(findings: readonly Finding[]) {
    const fresh = findings.filter((finding) => !reported.has(JSON.stringify(finding)))
    for (const finding of fresh) {
      reported.add(JSON.stringify(finding))
      log.info(name + '.invalid', { ...finding })
    }
  }

  function load(): T | undefined {
    const stored = file.read()
    if (!stored.ok && stored.reason === 'io') {
      if (!unreadable) log.warn(name + '.read', { reason: stored.reason })
      unreadable = true
      return undefined
    }
    unreadable = false
    const { value, invalid } = parse(contentOf(stored))
    report(stored.ok ? invalid : [{ reason: stored.reason }])
    known = value
    return value
  }

  return {
    read: () => known ?? load(),
    write(change) {
      if (!writeFailure(file.update(change))) {
        known = undefined
        return { saved: true }
      }
      log.warn(name + '.write', { reason: 'unsaved' })
      return { reason: 'unsaved' }
    }
  }
}

/**
 * Ein Teil des Stands, den nur ein Modul nimmt. Nach jedem Lesen läuft `migrate` einmal darüber: Es darf selbst
 * schreiben (Umzug eines alten Schlüssels) und gibt den Teil, der wirkt. Wirft es, gilt der gelesene Teil. Solange die
 * Datei nicht lesbar ist, gilt `fallback`, und nichts zieht um.
 */
export function storedPart<T extends object, V>(
  { read }: StoredState<T>,
  { select, migrate, fallback }: { select(state: T): V; migrate(part: V): V; fallback: V }
): () => V {
  let of: T | undefined
  let part = fallback
  return () => {
    const state = read()
    if (state === undefined) return fallback
    if (state === of) return part
    of = state
    part = select(state)
    try {
      part = migrate(part)
    } catch {
      // Der alte Schlüssel bleibt stehen; der Umzug läuft nach dem nächsten Lesen noch einmal.
    }
    return part
  }
}
