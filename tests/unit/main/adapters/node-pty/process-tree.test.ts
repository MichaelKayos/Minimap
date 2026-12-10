import { describe, expect, it } from 'vitest'
import {
  attachedDescendants,
  killTargets,
  parseProcessTable,
  processesBelow,
  sessionGroups,
  type ProcessRow
} from '@src/main/adapters/node-pty/process-tree'

/** `ps -A -o pid= -o ppid= -o pgid= -o tty=` unter Linux (procps): ohne Terminal `?`. */
const LINUX = `    1     0     1 ?
  400     1   400 ?
  500   400   500 pts/3
  501   500   500 pts/3
  510   500   510 pts/3
  511   510   510 pts/3
  520   500   520 ?
  600   400   600 pts/4
`

/** Dasselbe unter macOS: ohne Terminal `??`, Terminals heißen `ttys…`. */
const MACOS = `    1     0     1 ??
  400     1   400 ??
  500   400   500 ttys003
  510   500   510 ttys003
  520   500   520 ??
  600   400   600 ttys004
`

const row = (pid: number, ppid: number, pgid: number, tty: string, command = ''): ProcessRow => ({
  pid,
  ppid,
  pgid,
  tty,
  command
})

describe('Prozessgruppen der Sitzung einer Shell (terminal/25)', () => {
  it('liest die Prozessliste von Linux und macOS, mit und ohne Befehlszeile; Zeilen, die nicht passen, fallen weg', () => {
    expect(parseProcessTable(LINUX)).toHaveLength(8)
    expect(parseProcessTable(MACOS)[2]).toEqual(row(500, 400, 500, 'ttys003'))
    expect(parseProcessTable('  7  1  7 pts/1 npm run  dev ')).toEqual([row(7, 1, 7, 'pts/1', 'npm run  dev')])
    expect(parseProcessTable('PID PPID PGID TT\n  12 kaputt\n\n')).toEqual([])
  })

  it('Linux: die Gruppe der Shell und jeder Job mit demselben Terminal; kein fremdes Terminal, kein Dienst ohne Terminal', () => {
    expect(sessionGroups(parseProcessTable(LINUX), 500, 400)).toEqual([500, 510])
  })

  it('macOS: dasselbe mit den Namen von macOS', () => {
    expect(sessionGroups(parseProcessTable(MACOS), 500, 400)).toEqual([500, 510])
  })

  it('nie die Gruppe von Minimap selbst und nie Gruppe 0 oder 1', () => {
    const rows = [
      row(500, 400, 500, 'pts/3'),
      row(700, 500, 400, 'pts/3'),
      row(701, 500, 1, 'pts/3'),
      row(702, 500, 0, 'pts/3'),
      row(400, 1, 400, 'pts/1')
    ]
    expect(sessionGroups(rows, 500, 400)).toEqual([500])
  })

  it('ohne Zeile oder ohne Terminal der Shell: nur ihre eigene Gruppe', () => {
    expect(sessionGroups([], 500, 400)).toEqual([500])
    expect(sessionGroups([row(500, 1, 500, '?'), row(520, 1, 520, '?')], 500, 400)).toEqual([500])
  })
})

/**
 * Ein Session-Terminal unter Linux: die Login-Shell (500) mit `claude` (501),
 * dessen Kind (502) und ein gelöster Dienst (520, eigene Sitzung ohne Terminal)
 * mit seiner Session (521); dazu ein Prozess am Terminal ohne Elternteil (530)
 * in der Gruppe der Shell.
 */
const SESSION_TERMINAL = [
  row(1, 0, 1, '?'),
  row(400, 1, 400, '?'),
  row(500, 400, 500, 'pts/3', '-zsh'),
  row(501, 500, 500, 'pts/3', 'claude attach abc'),
  row(502, 501, 502, 'pts/3', 'node werkzeug.js'),
  row(520, 501, 520, '?', 'claude daemon run'),
  row(521, 520, 520, '?', 'claude --session'),
  row(530, 1, 500, 'pts/3', 'sleep 600')
]

describe('Was das harte Ende trifft (terminal/25, entschieden 2026-12-10)', () => {
  it('descendants: nur die Nachkommen am Terminal, je PID; nie ein gelöster Dienst samt Sessions, nie ein Prozess ohne Elternteil', () => {
    expect(attachedDescendants(SESSION_TERMINAL, 500).map(({ pid }) => pid)).toEqual([501, 502])
    expect(killTargets(SESSION_TERMINAL, 500, 'descendants', 400)).toEqual({ groups: [], pids: [500, 501, 502] })
  })

  it('session: jede Gruppe am Terminal, auch die des Prozesses ohne Elternteil; der gelöste Dienst bleibt', () => {
    expect(killTargets(SESSION_TERMINAL, 500, 'session', 400)).toEqual({ groups: [500, 502], pids: [] })
  })

  it('ohne Momentaufnahme nur die Wurzel: ihre Gruppe oder sie selbst', () => {
    expect(killTargets(undefined, 500, 'session', 400)).toEqual({ groups: [500], pids: [] })
    expect(killTargets(undefined, 500, 'descendants', 400)).toEqual({ groups: [], pids: [500] })
  })

  it('descendants: nie Minimap selbst und nie PID 1, auch nicht als Nachkomme', () => {
    const rows = [row(500, 400, 500, 'pts/3'), row(400, 500, 400, 'pts/3'), row(1, 500, 1, 'pts/3')]
    expect(killTargets(rows, 500, 'descendants', 400).pids).toEqual([500])
  })

  it('hat die Wurzel kein Terminal mehr (schon geendet), keine Nachkommen', () => {
    expect(attachedDescendants([row(500, 1, 500, '?'), row(501, 500, 500, '?')], 500)).toEqual([])
  })
})

describe('Was die Rückfrage nennt, ist was das Schließen beendet (terminal/49)', () => {
  it('session: erst die Nachkommen, dann die übrigen Mitglieder der Gruppen; ohne die Wurzel und ohne den gelösten Dienst', () => {
    expect(processesBelow(SESSION_TERMINAL, 500, 'session', 400).map(({ command }) => command)).toEqual([
      'claude attach abc',
      'node werkzeug.js',
      'sleep 600'
    ])
  })

  it('descendants: nur die Nachkommen am Terminal', () => {
    expect(processesBelow(SESSION_TERMINAL, 500, 'descendants', 400).map(({ command }) => command)).toEqual([
      'claude attach abc',
      'node werkzeug.js'
    ])
  })
})
