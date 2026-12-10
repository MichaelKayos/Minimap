/**
 * Unter macOS und Linux: die Prozessgruppen der Sitzung eines Terminals
 * (terminal/25, ADR 0018). node-pty startet die Shell als Leiter einer eigenen
 * Sitzung mit dem Terminal als steuerndem Terminal; jeder Job der Shell liegt in
 * einer eigenen Gruppe derselben Sitzung. Zur Sitzung zählt, wer dasselbe
 * steuernde Terminal hat: Die Sitzungs-ID kennt `ps` nach POSIX nicht. Wer die
 * Sitzung verlässt (`setsid`), hat kein steuerndes Terminal mehr und bleibt;
 * dass der Hintergrunddienst von Claude Code das unter Unix tut, ist
 * angenommen, nicht gemessen (`terminal/50`).
 *
 * Die Gruppen stehen fest, solange der Leiter lebt: Nach seinem Ende verlieren
 * die übrigen Prozesse unter Linux das steuernde Terminal, und ihre Eltern
 * wechseln. Darum merkt sich der Adapter sie vor dem ersten Signal.
 */
import { execFile, execFileSync } from 'node:child_process'

export interface ProcessRow {
  pid: number
  pgid: number
  /** Das steuernde Terminal, wie `ps` es nennt; ohne eins `?` (Linux) oder `??` (macOS). */
  tty: string
}

/** Was `unixPty` von den Prozessen des Systems braucht. Wirft nie. */
export interface SessionProcesses {
  /** Die Gruppen der Sitzung von `leader`; ohne Prozessliste nur seine eigene. */
  groups(leader: number): Promise<readonly number[]>
  /** Dasselbe sofort, beim Beenden der App. */
  groupsNow(leader: number): readonly number[]
  /** SIGKILL an jede Gruppe. */
  kill(groups: readonly number[]): void
}

/** Liest `ps -A -o pid= -o pgid= -o tty=`; Zeilen, die nicht passen, fallen weg. */
export function parseProcessTable(text: string): ProcessRow[] {
  const rows: ProcessRow[] = []
  for (const line of text.split('\n')) {
    const match = /^\s*(\d+)\s+(\d+)\s+(\S+)\s*$/.exec(line)
    if (match) rows.push({ pid: Number(match[1]), pgid: Number(match[2]), tty: match[3] ?? '' })
  }
  return rows
}

const NO_TTY = new Set(['?', '??', '-'])

/**
 * Die Gruppen aller Prozesse mit demselben steuernden Terminal wie `leader`,
 * dazu seine eigene. Nie Gruppe 0 oder 1 und nie die Gruppe von `self` (Minimap).
 */
export function sessionGroups(rows: readonly ProcessRow[], leader: number, self: number): number[] {
  const own = rows.find((row) => row.pid === self)?.pgid
  const tty = rows.find((row) => row.pid === leader)?.tty
  const groups = new Set([leader])
  if (tty && !NO_TTY.has(tty)) for (const row of rows) if (row.tty === tty) groups.add(row.pgid)
  return [...groups].filter((group) => group > 1 && group !== own)
}

/**
 * Je Spalte ein `-o`: Nach POSIX (und unter macOS) gilt nach `=` der ganze Rest
 * des Arguments als Überschrift; `pid=,pgid=` gäbe nur eine Spalte.
 */
const PS_ARGS = ['-A', '-o', 'pid=', '-o', 'pgid=', '-o', 'tty=']
/** So lange darf `ps` brauchen; danach gilt nur die Gruppe der Shell. */
const PS_LIMIT_MS = 1_000

/** Über `ps` und `process.kill`. */
export function psSessionProcesses(self = process.pid): SessionProcesses {
  const fallback = (leader: number) => sessionGroups([], leader, self)
  return {
    groups: (leader) =>
      new Promise((resolve) => {
        execFile('ps', PS_ARGS, { timeout: PS_LIMIT_MS }, (error, stdout) =>
          resolve(error ? fallback(leader) : sessionGroups(parseProcessTable(stdout), leader, self))
        )
      }),
    groupsNow(leader) {
      try {
        const stdout = execFileSync('ps', PS_ARGS, { timeout: PS_LIMIT_MS, encoding: 'utf8' })
        return sessionGroups(parseProcessTable(stdout), leader, self)
      } catch {
        return fallback(leader)
      }
    },
    kill(groups) {
      for (const group of groups) {
        try {
          process.kill(-group, 'SIGKILL')
        } catch {
          // Die Gruppe ist schon leer.
        }
      }
    }
  }
}
