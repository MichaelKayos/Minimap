import { describe, expect, it } from 'vitest'
import { parseProcessTable, sessionGroups } from '../../../../../src/main/adapters/node-pty/session-groups'

/** `ps -A -o pid= -o pgid= -o tty=` unter Linux (procps): ohne Terminal `?`. */
const LINUX = `    1     1 ?
  400   400 ?
  500   500 pts/3
  501   500 pts/3
  510   510 pts/3
  511   510 pts/3
  520   520 ?
  600   600 pts/4
`

/** Dasselbe unter macOS: ohne Terminal `??`, Terminals heißen `ttys…`. */
const MACOS = `    1     1 ??
  400   400 ??
  500   500 ttys003
  510   510 ttys003
  520   520 ??
  600   600 ttys004
`

describe('Prozessgruppen der Sitzung eines Terminals (terminal/25)', () => {
  it('liest die Prozessliste von Linux und macOS; Zeilen, die nicht passen, fallen weg', () => {
    expect(parseProcessTable(LINUX)).toHaveLength(8)
    expect(parseProcessTable(MACOS)[2]).toEqual({ pid: 500, pgid: 500, tty: 'ttys003' })
    expect(parseProcessTable('PID PGID TT\n  12 kaputt\n\n')).toEqual([])
  })

  it('Linux: die Gruppe der Shell und jeder Job mit demselben Terminal; kein fremdes Terminal, kein Dienst ohne Terminal', () => {
    expect(sessionGroups(parseProcessTable(LINUX), 500, 400)).toEqual([500, 510])
  })

  it('macOS: dasselbe mit den Namen von macOS', () => {
    expect(sessionGroups(parseProcessTable(MACOS), 500, 400)).toEqual([500, 510])
  })

  it('nie die Gruppe von Minimap selbst und nie Gruppe 0 oder 1', () => {
    const rows = [
      { pid: 500, pgid: 500, tty: 'pts/3' },
      { pid: 700, pgid: 400, tty: 'pts/3' },
      { pid: 701, pgid: 1, tty: 'pts/3' },
      { pid: 702, pgid: 0, tty: 'pts/3' },
      { pid: 400, pgid: 400, tty: 'pts/1' }
    ]
    expect(sessionGroups(rows, 500, 400)).toEqual([500])
  })

  it('ohne Zeile oder ohne Terminal der Shell: nur ihre eigene Gruppe', () => {
    expect(sessionGroups([], 500, 400)).toEqual([500])
    expect(
      sessionGroups(
        [
          { pid: 500, pgid: 500, tty: '?' },
          { pid: 520, pgid: 520, tty: '?' }
        ],
        500,
        400
      )
    ).toEqual([500])
  })
})
