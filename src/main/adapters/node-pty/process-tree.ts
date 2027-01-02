/**
 * Unter macOS und Linux: welche Prozesse zu einem Terminal gehören, aus einer
 * Momentaufnahme von `ps` (terminal/25, terminal/49, ADR 0018). Dieselbe
 * Rechnung entscheidet, was das harte Ende trifft und was `tree` nennt,
 * damit die Rückfrage vor dem Schließen genau das zeigt, was das Schließen beendet.
 *
 * Zwei Arten (`PtyProcessTree` im Port, entschieden 2026-12-10):
 * - `session` (Shells): die Prozessgruppen der Sitzung. node-pty startet die
 *   Shell als Leiter einer eigenen Sitzung mit dem Terminal als steuerndem
 *   Terminal; jeder Job liegt in einer eigenen Gruppe derselben Sitzung. Zur
 *   Sitzung zählt, wer dasselbe steuernde Terminal hat: Die Sitzungs-ID kennt
 *   `ps` nach POSIX nicht. Auch wer seinen Elternteil verloren hat
 *   (`( cmd & )`), zählt, solange er am Terminal hängt.
 * - `descendants` (Session- und Start-Terminals, `claude attach` und
 *   `claude --bg`): nur die Nachkommen über die Elternkette, solange sie am
 *   Terminal hängen. Wer sich gelöst hat (`setsid`, ein eigener Dienst) oder
 *   seinen Elternteil verloren hat, bleibt, und mit ihm seine Nachkommen: Der
 *   Hintergrunddienst von Claude Code und seine Sessions sind so nie dabei.
 *   Beendet wird je PID, nie eine Gruppe: Ein umgehängter Prozess kann in der
 *   Gruppe der Wurzel liegen.
 *
 * Die Momentaufnahme muss vor dem Ende der Wurzel stehen: Danach verlieren die
 * übrigen Prozesse unter Linux das steuernde Terminal, und ihre Eltern wechseln.
 */
import { execFile, execFileSync } from 'node:child_process'
import type { PtyProcess, PtyProcessTree } from '../../ports/pty'

/** Eine Zeile von `ps`. */
export interface ProcessRow {
  pid: number
  ppid: number
  pgid: number
  /** Das steuernde Terminal, wie `ps` es nennt; ohne eins `?` (Linux) oder `??` (macOS). */
  tty: string
  /** Prozent eines Kerns, wie `ps` (`pcpu`) ihn nennt; nur in der Prozessliste (`process-list.ts`). */
  cpu?: number
  /** Der belegte Arbeitsspeicher (`rss`) in Bytes; nur in der Prozessliste. */
  memory?: number
  /** Die Befehlszeile; leer, wenn `ps` sie nicht lieferte (`snapshot`) oder sie fehlt (Zombie). */
  command: string
}

export type ProcessTable = readonly ProcessRow[]

/**
 * Liest `ps -o pid= -o ppid= -o pgid= -o tty= [-o args=]`; Zeilen, die nicht
 * passen, fallen weg.
 */
export function parseProcessTable(text: string): ProcessRow[] {
  return text.split('\n').flatMap((line) => {
    const match = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+)(?:\s(.*))?$/.exec(line)
    if (!match) return []
    const [, pid, ppid, pgid, tty, command] = match
    return [{ pid: Number(pid), ppid: Number(ppid), pgid: Number(pgid), tty: tty!, command: (command ?? '').trim() }]
  })
}

const NO_TTY = new Set(['?', '??', '-'])

/** Das steuernde Terminal von `pid`; `undefined`, wenn er fehlt oder keins hat. */
function ttyOf(rows: ProcessTable, pid: number): string | undefined {
  const tty = rows.find((row) => row.pid === pid)?.tty
  return tty && !NO_TTY.has(tty) ? tty : undefined
}

/**
 * Die Gruppen aller Prozesse mit demselben steuernden Terminal wie `leader`,
 * dazu seine eigene. Nie Gruppe 0 oder 1 und nie die Gruppe von `self` (Minimap).
 */
export function sessionGroups(rows: ProcessTable, leader: number, self: number): number[] {
  const own = rows.find((row) => row.pid === self)?.pgid
  const tty = ttyOf(rows, leader)
  const groups = new Set([leader])
  if (tty) for (const row of rows) if (row.tty === tty) groups.add(row.pgid)
  return [...groups].filter((group) => group > 1 && group !== own)
}

/**
 * Die Nachkommen von `root` über die Elternkette, die flachsten zuerst, in einer
 * Ebene nach PID, ohne `root`. Nur wer am Terminal von `root` hängt: Ein
 * gelöster Prozess fehlt samt seinen Nachkommen.
 */
export function attachedDescendants(rows: ProcessTable, root: number): ProcessRow[] {
  const tty = ttyOf(rows, root)
  if (!tty) return []
  const children = new Map<number, ProcessRow[]>()
  for (const row of rows) {
    if (row.pid === row.ppid || row.tty !== tty) continue
    children.set(row.ppid, [...(children.get(row.ppid) ?? []), row])
  }
  const found: ProcessRow[] = []
  const seen = new Set([root])
  let level = [root]
  while (level.length) {
    const next = level.flatMap((pid) => children.get(pid) ?? []).sort((a, b) => a.pid - b.pid)
    level = []
    for (const row of next) {
      if (seen.has(row.pid)) continue
      seen.add(row.pid)
      found.push(row)
      level.push(row.pid)
    }
  }
  return found
}

/** Was das harte Ende trifft: SIGKILL an jede Gruppe und an jede PID. */
export interface KillTargets {
  groups: readonly number[]
  pids: readonly number[]
}

/** Ohne Momentaufnahme (`ps` scheiterte) nur die Wurzel: ihre Gruppe bei `session`, sie selbst sonst. */
export function killTargets(
  rows: ProcessTable | undefined,
  root: number,
  tree: PtyProcessTree,
  self: number
): KillTargets {
  if (tree === 'session') return { groups: sessionGroups(rows ?? [], root, self), pids: [] }
  const below = rows ? attachedDescendants(rows, root).map((row) => row.pid) : []
  return { groups: [], pids: [root, ...below].filter((pid) => pid > 1 && pid !== self) }
}

/** Ein Prozess, wie der Port ihn nennt: was `ps` nicht lieferte, fehlt. */
function portProcess({ pid, command, cpu, memory }: ProcessRow): PtyProcess {
  return { pid, command, ...(cpu === undefined ? {} : { cpu }), ...(memory === undefined ? {} : { memory }) }
}

/**
 * Die Prozesse, die das Beenden träfe, ohne `root` (terminal/49, terminal/74): erst die
 * Nachkommen, flachste zuerst, dann bei `session` die übrigen Mitglieder der
 * Gruppen nach PID, etwa ein Job, dessen Elternteil schon geendet hat.
 */
export function processesBelow(rows: ProcessTable, root: number, tree: PtyProcessTree, self: number): PtyProcess[] {
  const below = attachedDescendants(rows, root)
  if (tree === 'session') {
    const groups = new Set(sessionGroups(rows, root, self))
    const seen = new Set([root, ...below.map((row) => row.pid)])
    below.push(...rows.filter((row) => groups.has(row.pgid) && !seen.has(row.pid)).sort((a, b) => a.pid - b.pid))
  }
  return below.map(portProcess)
}

/** Was `unixPty` von den Prozessen des Systems braucht. Wirft nie. */
export interface UnixProcesses {
  /** Die PID von Minimap: ihre Gruppe trifft nie ein SIGKILL. */
  readonly self: number
  /** Eine Momentaufnahme ohne Befehlszeilen; `undefined`, wenn `ps` scheitert oder zu lange braucht. */
  snapshot(): Promise<ProcessTable | undefined>
  /** Dasselbe sofort, beim Beenden der App: eine für alle Terminals. */
  snapshotNow(): ProcessTable | undefined
  /** Signal an jede Gruppe und jede PID; was schon weg ist, zählt nicht. */
  kill(targets: KillTargets, signal?: 'SIGHUP' | 'SIGKILL'): void
}

/**
 * Je Spalte ein `-o`: Nach POSIX (und unter macOS) gilt nach `=` der ganze Rest
 * des Arguments als Überschrift; `pid=,pgid=` gäbe nur eine Spalte. Ohne
 * Befehlszeile: Die Ausgabe bleibt klein, `ps` schnell.
 */
const SNAPSHOT_ARGS = ['-A', '-o', 'pid=', '-o', 'ppid=', '-o', 'pgid=', '-o', 'tty=']
/** So lange darf `ps` vor dem Beenden brauchen; danach gilt nur die Wurzel. */
const SNAPSHOT_LIMIT_MS = 1_000

function signalAll(ids: readonly number[], signal: 'SIGHUP' | 'SIGKILL'): void {
  for (const id of ids) {
    try {
      process.kill(id, signal)
    } catch {
      // Schon beendet.
    }
  }
}

/** Über `ps` und `process.kill`. */
export function psProcesses(self = process.pid): UnixProcesses {
  return {
    self,
    snapshot: () =>
      new Promise((resolve) => {
        execFile('ps', SNAPSHOT_ARGS, { timeout: SNAPSHOT_LIMIT_MS }, (error, stdout) =>
          resolve(error ? undefined : parseProcessTable(stdout))
        )
      }),
    snapshotNow() {
      try {
        return parseProcessTable(execFileSync('ps', SNAPSHOT_ARGS, { timeout: SNAPSHOT_LIMIT_MS, encoding: 'utf8' }))
      } catch {
        return undefined
      }
    },
    kill({ groups, pids }, signal = 'SIGKILL') {
      signalAll(
        groups.map((group) => -group),
        signal
      )
      signalAll(pids, signal)
    }
  }
}
