/**
 * Die Sitzung eines Terminals unter macOS und Linux (terminal/54): node-pty
 * startet jedes Terminal mit `setsid` (Linux `forkpty`, macOS
 * `POSIX_SPAWN_SETSID`), der Prozess des Terminals führt also eine eigene
 * Sitzung und Prozessgruppe mit seiner PID. `force` beendet jeden Prozess
 * darin, auch ein Kind, das SIGHUP ignoriert.
 */
import { execFile } from 'node:child_process'
import type { Logger } from '../../ports/logger'

/** Eine Zeile der Prozessliste. `session` fehlt, wo `ps` sie nicht kennt (macOS meldet 0). */
export interface ProcessRow {
  pid: number
  parent: number
  group: number
  session?: number
}

/** Was das Beenden einer Sitzung vom System braucht; im Test ersetzbar. */
export interface SessionProcesses {
  /** Alle Prozesse des Systems; leer, wenn die Liste nicht zu lesen ist. */
  list(): Promise<readonly ProcessRow[]>
  /** Wie `process.kill`; eine negative PID meint die Gruppe. Wirft nie. */
  signal(pid: number, signal: 'SIGHUP' | 'SIGKILL'): void
}

/** So lange haben die Prozesse der Sitzung nach SIGHUP Zeit, dann kommt SIGKILL. */
const SESSION_KILL_AFTER_MS = 1_000

/** Bis dahin muss `ps` geantwortet haben; sonst gilt die Liste als leer. */
const LIST_TIMEOUT_MS = 1_000

const PS_ARGS = ['-A', '-o', 'pid=,ppid=,pgid=,sess=']

/** Liest die Ausgabe von `ps -A -o pid=,ppid=,pgid=,sess=`; unlesbare Zeilen fallen weg. */
export function parseProcessList(text: string): ProcessRow[] {
  return text.split('\n').flatMap((line) => {
    const [pid, parent, group, session] = line.trim().split(/\s+/).map(Number)
    if (!Number.isInteger(pid) || !Number.isInteger(parent) || !Number.isInteger(group)) return []
    const row: ProcessRow = { pid: pid!, parent: parent!, group: group! }
    return Number.isInteger(session) && session! > 0 ? [{ ...row, session: session! }] : [row]
  })
}

/**
 * Die Prozesse der Sitzung von `leader`: gleiche Sitzung, die Gruppe des
 * Terminals (sie trägt seine PID) oder eines schon bekannten Prozesses, jeder
 * schon bekannte Prozess (`known`) und jeder Nachfahre davon, auch einer, der
 * sich mit eigener Sitzung gelöst hat. Die Nachfahren zählen, weil macOS die
 * Sitzung nicht meldet. Nie die App selbst (`self`) und nie PID 1. Eine PID,
 * die nur gleich der des beendeten Terminals ist, zählt nicht: Sie kann schon
 * einem fremden Prozess gehören.
 */
export function sessionMembers(
  rows: readonly ProcessRow[],
  leader: number,
  self: number,
  known: ReadonlySet<number> = new Set()
): number[] {
  const groups = new Set([leader, ...rows.filter((row) => known.has(row.pid)).map((row) => row.group)])
  const members = new Set<number>()
  const belongs = (row: ProcessRow): boolean =>
    known.has(row.pid) || row.session === leader || groups.has(row.group) || members.has(row.parent)
  // Nachfahren hängen an ihren Eltern: so oft, bis nichts mehr dazukommt.
  for (let size = -1; size !== members.size;) {
    size = members.size
    for (const row of rows) if (row.pid > 1 && row.pid !== self && belongs(row)) members.add(row.pid)
  }
  return [...members]
}

/** Die Gruppen der Prozesse `pids`, dazu die des Terminals selbst; nie 0 oder 1 (`kill(-1)` träfe alle Prozesse). */
export function groupsOf(rows: readonly ProcessRow[], pids: readonly number[], leader: number): number[] {
  const wanted = new Set(pids)
  const groups = new Set([leader, ...rows.filter((row) => wanted.has(row.pid)).map((row) => row.group)])
  return [...groups].filter((group) => group > 1)
}

type RunPs = (
  file: string,
  args: string[],
  options: { timeout: number },
  done: (error: Error | null, stdout: string) => void
) => void

/** `ps` und `process.kill` des Systems. `run` ist im Test ersetzbar. */
export function systemProcesses(log: Pick<Logger, 'error'>, run: RunPs = execFile): SessionProcesses {
  return {
    list: () =>
      new Promise((resolve) =>
        run('ps', PS_ARGS, { timeout: LIST_TIMEOUT_MS }, (error, stdout) => {
          if (error) log.error('Prozesse der Sitzung lesen', error)
          resolve(error ? [] : parseProcessList(stdout))
        })
      ),
    signal(pid, signal) {
      try {
        process.kill(pid, signal)
      } catch {
        // Schon beendet.
      }
    }
  }
}

interface EndSession {
  leader: number
  /** Die App selbst; sie gehört nie dazu. */
  self: number
  /** Beendet den Prozess des Terminals hart, wie bisher `force`. */
  killLeader(): void
  processes: SessionProcesses
  wait(ms: number): Promise<void>
}

/**
 * `force` unter Unix: Erst die Liste (danach hängen die Kinder nicht mehr am
 * Terminal), dann SIGKILL an den Prozess des Terminals und SIGHUP an die
 * Gruppen seiner Sitzung, nach `SESSION_KILL_AFTER_MS` SIGKILL an jeden
 * Prozess, der dann noch zur Sitzung gehört. Restrisiko: Vergibt das System
 * die PID eines vorher gesehenen Prozesses binnen dieser Sekunde neu, trifft
 * das SIGKILL einen fremden Prozess (für die PID des Terminals ausgeschlossen,
 * siehe `sessionMembers`); in Kauf genommen (terminal/54).
 */
export async function endSession({ leader, self, killLeader, processes, wait }: EndSession): Promise<void> {
  const rows = await processes.list()
  const before = sessionMembers(rows, leader, self)
  killLeader()
  for (const group of groupsOf(rows, before, leader)) processes.signal(-group, 'SIGHUP')
  await wait(SESSION_KILL_AFTER_MS)
  const known = new Set(before.filter((pid) => pid !== leader))
  for (const pid of sessionMembers(await processes.list(), leader, self, known)) processes.signal(pid, 'SIGKILL')
}
