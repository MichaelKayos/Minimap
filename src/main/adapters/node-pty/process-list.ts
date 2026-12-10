/**
 * Die Prozessliste unter macOS und Linux (terminal/49): ein `ps` mit
 * Befehlszeilen für alle Terminals, die zugleich fragen. Was davon unter einem
 * Terminal läuft, rechnet `processesBelow` (`process-tree.ts`) wie für das
 * Beenden. Nur auf Anfrage, nie laufend.
 */
import { execFile } from 'node:child_process'
import { parseProcessTable, type ProcessTable } from './process-tree'

/** Die rohe Ausgabe von `ps`; `undefined`, wenn es scheiterte oder zu lange brauchte. */
export type ListProcesses = () => Promise<string | undefined>

/** So lange darf `ps` brauchen; danach gilt die Antwort als nicht feststellbar. */
const LIST_LIMIT_MS = 2_000

/** `ps` unter macOS und Linux: alle Prozesse mit Elternteil, Gruppe, Terminal und ganzer Befehlszeile. */
export const listProcesses: ListProcesses = () =>
  new Promise((resolve) => {
    execFile(
      'ps',
      // Je Spalte ein eigenes `-o`: Nach POSIX und unter macOS gilt nach `=` der Rest als Überschrift (`process-tree.ts`).
      ['-A', '-ww', '-o', 'pid=', '-o', 'ppid=', '-o', 'pgid=', '-o', 'tty=', '-o', 'args='],
      { timeout: LIST_LIMIT_MS, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout) => resolve(error ? undefined : stdout)
    )
  })

/**
 * Eine Abfrage für alle, die fragen, während sie läuft: 20 Shells kosten ein
 * `ps`. Wer danach fragt, bekommt eine neue.
 */
export function sharedProcessList(list: ListProcesses): () => Promise<ProcessTable | undefined> {
  let running: Promise<ProcessTable | undefined> | undefined
  return () => {
    running ??= list()
      .then((text) => (text === undefined ? undefined : parseProcessTable(text)))
      .catch(() => undefined)
      .finally(() => (running = undefined))
    return running
  }
}
