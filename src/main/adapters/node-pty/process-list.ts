/**
 * Die Prozessliste unter macOS und Linux (terminal/49): ein `ps` für alle
 * Terminals, die zugleich fragen. Daraus die Nachkommen des Prozesses eines
 * Terminals. Nur auf Anfrage, nie laufend.
 */
import { execFile } from 'node:child_process'
import type { PtyProcess } from '../../ports/pty'

/** Eine Zeile der Prozessliste. */
interface ProcessRow {
  pid: number
  parent: number
  command: string
}

/** Die rohe Ausgabe von `ps`; `undefined`, wenn es scheiterte oder zu lange brauchte. */
export type ListProcesses = () => Promise<string | undefined>

/** So lange darf `ps` brauchen; danach gilt die Antwort als nicht feststellbar. */
const LIST_LIMIT_MS = 2_000

/** `ps` unter macOS und Linux: alle Prozesse mit Elternteil und ganzer Befehlszeile. */
export const listProcesses: ListProcesses = () =>
  new Promise((resolve) => {
    execFile(
      'ps',
      // Je Spalte ein eigenes `-o`: Nach POSIX und unter macOS gilt nach `=` der Rest als Überschrift (wie `session-groups.ts`).
      ['-A', '-ww', '-o', 'pid=', '-o', 'ppid=', '-o', 'args='],
      { timeout: LIST_LIMIT_MS, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout) => resolve(error ? undefined : stdout)
    )
  })

/** Liest die Ausgabe von `ps -o pid= -o ppid= -o args=`; unlesbare Zeilen fallen weg. */
export function parseProcessList(text: string): ProcessRow[] {
  return text.split('\n').flatMap((line) => {
    const match = /^\s*(\d+)\s+(\d+)\s?(.*)$/.exec(line)
    return match ? [{ pid: Number(match[1]), parent: Number(match[2]), command: match[3]!.trim() }] : []
  })
}

/** Die Nachkommen von `root`, flachste zuerst, innerhalb einer Ebene nach PID. */
export function descendantsOf(rows: readonly ProcessRow[], root: number): PtyProcess[] {
  const children = new Map<number, ProcessRow[]>()
  for (const row of rows) {
    if (row.pid === row.parent) continue
    children.set(row.parent, [...(children.get(row.parent) ?? []), row])
  }
  const found: PtyProcess[] = []
  const seen = new Set([root])
  let level = [root]
  while (level.length) {
    const next = level.flatMap((pid) => children.get(pid) ?? []).sort((a, b) => a.pid - b.pid)
    level = []
    for (const row of next) {
      if (seen.has(row.pid)) continue
      seen.add(row.pid)
      found.push({ command: row.command })
      level.push(row.pid)
    }
  }
  return found
}

/**
 * Eine Abfrage für alle, die fragen, während sie läuft: 20 Shells kosten ein
 * `ps`. Wer danach fragt, bekommt eine neue.
 */
export function sharedProcessList(list: ListProcesses): () => Promise<ProcessRow[] | undefined> {
  let running: Promise<ProcessRow[] | undefined> | undefined
  return () => {
    running ??= list()
      .then((text) => (text === undefined ? undefined : parseProcessList(text)))
      .catch(() => undefined)
      .finally(() => (running = undefined))
    return running
  }
}
