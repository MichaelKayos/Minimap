/**
 * Adapter des Ports `EventJournal` (erweiterungen/15, ADR 0027): das Journal
 * der Ereignisse als Dateien mit JSON-Zeilen unter `userData/events/`, je Tag
 * eine (`./files`), eine Hülle je Zeile, wie sie über jede Verbindung geht.
 *
 * - **Anhängen:** synchron, eine ganze Zeile je Ereignis, in der Reihenfolge
 *   des Sinks. Ereignisse sind selten (Q34); so ist ein Ereignis, das der Sink
 *   weitergab, auch schon für `since` und die CLI lesbar. Ohne `fsync`: Nach
 *   einem Absturz der App steht die Zeile im Cache des Systems. Nach einem
 *   Absturz des Systems kann das Ende fehlen; ein Cursor darauf ist dann
 *   unbekannt (`expired`), und der Client liest den Stand neu.
 * - **Halb geschriebene Zeile:** Beim Öffnen der Datei schneidet das Journal ein
 *   Stück ohne `\n` am Ende ab, bevor es anhängt; Leser zählen nur ganze Zeilen
 *   und überspringen, was kein Ereignis ist (`./read`).
 * - **Grenzen:** Beim Wechsel in eine neue Datei (neuer Tag, voller Teil, Start)
 *   fallen die ältesten Dateien weg (`toRemove`): höchstens 7 Tage und 50 MB.
 */
import {
  closeSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  truncateSync,
  writeSync
} from 'node:fs'
import { join } from 'node:path'
import { JOURNAL_PAGE } from '../../../shared/contract/events/since'
import type { CoreEvent } from '../../../shared/contract/events'
import type { EventJournal } from '../../ports/event-journal'
import {
  byAge,
  dayOf,
  fileName,
  journalFile,
  JOURNAL_LIMITS,
  toRemove,
  type JournalFile,
  type JournalLimits
} from './files'
import { journalLines, parseJournalLine } from './read'

export { readJournal } from './read'

interface JournalOptions {
  /** Der Ordner des Journals, `userData/events`; das Journal legt ihn an. */
  readonly folder: string
  /** Nur für Tests kleiner; sonst `JOURNAL_LIMITS`. */
  readonly limits?: Partial<JournalLimits>
  /** Wohin ein Fehler beim Schreiben geht, einmal bis zum nächsten Erfolg. Ohne Angabe in die Konsole. */
  readonly log?: (operation: string, error: unknown) => void
}

interface OpenFile extends JournalFile {
  readonly fd: number
  size: number
}

/** Schneidet ein halb geschriebenes Ende ab; zurück kommt die Größe danach (0 ohne Datei). */
function cutTornTail(path: string): number {
  let bytes: Buffer
  try {
    bytes = readFileSync(path)
  } catch {
    return 0
  }
  const whole = bytes.lastIndexOf(10) + 1
  if (whole !== bytes.length) truncateSync(path, whole)
  return whole
}

/** Eine Datei, die gerade nicht weg kann (unter Windows offen in einem Leser), fällt beim nächsten Wechsel weg. */
function removeQuietly(path: string): void {
  try {
    rmSync(path, { force: true })
  } catch {
    // Bleibt bis zum nächsten Wechsel liegen.
  }
}

function writeAll(fd: number, line: Buffer): void {
  let written = 0
  while (written < line.length) written += writeSync(fd, line, written)
}

export function fileEventJournal({ folder, limits: given, log }: JournalOptions): EventJournal {
  const limits: JournalLimits = { ...JOURNAL_LIMITS, ...given }
  const report = log ?? ((operation, error) => console.error(operation, error))
  let current: OpenFile | undefined
  let failing = false

  function listed(): (JournalFile & { size: number })[] {
    return readdirSync(folder).flatMap((name) => {
      const file = journalFile(name)
      return file ? [{ ...file, size: statSync(join(folder, name)).size }] : []
    })
  }

  function close(): void {
    if (current) closeSync(current.fd)
    current = undefined
  }

  /** `present`: die eben gelesene Liste des Ordners, sonst liest `open` sie selbst. */
  function open(file: JournalFile, present = listed()): OpenFile {
    close()
    const path = join(folder, fileName(file))
    const size = cutTornTail(path)
    const opened: OpenFile = { ...file, fd: openSync(path, 'a', 0o600), size }
    current = opened
    for (const old of toRemove(present, file, limits)) removeQuietly(join(folder, fileName(old)))
    return opened
  }

  /** Die Datei für ein Ereignis zur Zeit `at`: nie zurück in eine ältere, damit die Reihenfolge hält. */
  function fileFor(at: number): OpenFile {
    const day = dayOf(at)
    if (!current) {
      mkdirSync(folder, { recursive: true, mode: 0o700 })
      const present = listed()
      const newest = [...present].sort(byAge).at(-1)
      current = open(newest && newest.day >= day ? newest : { day, part: 1 }, present)
    }
    if (day > current.day) return open({ day, part: 1 })
    if (current.size >= limits.partBytes) return open({ day: current.day, part: current.part + 1 })
    return current
  }

  function append(event: CoreEvent): void {
    const line = Buffer.from(JSON.stringify(event) + '\n', 'utf8')
    const file = fileFor(event.at)
    writeAll(file.fd, line)
    file.size += line.length
  }

  return {
    deliver(event) {
      try {
        append(event)
        failing = false
      } catch (error) {
        try {
          close()
        } catch {
          // Schon zu: Beim nächsten Ereignis öffnet das Journal neu.
          current = undefined
        }
        if (!failing) report('Journal der Ereignisse schreiben', error)
        failing = true
      }
    },
    async since(cursor, keep = () => true) {
      const events: CoreEvent[] = []
      // Ohne Cursor gilt alles ab dem ältesten Ereignis.
      let found = cursor === undefined
      for await (const line of journalLines(folder)) {
        if (!found) {
          // Erst der schnelle Blick, dann das Schema: Nur die Zeile mit dem Cursor wird vorher gelesen.
          found = line.includes(`"id":"${cursor}"`) && parseJournalLine(line)?.id === cursor
          continue
        }
        const event = parseJournalLine(line)
        if (!event || !keep(event)) continue
        if (events.length === JOURNAL_PAGE) return { events, more: true }
        events.push(event)
      }
      return found ? { events, more: false } : { reason: 'expired' }
    },
    dispose() {
      try {
        close()
      } catch {
        current = undefined
      }
    }
  }
}
