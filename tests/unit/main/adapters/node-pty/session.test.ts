import { describe, expect, it, vi } from 'vitest'
import {
  groupsOf,
  killSessionsNow,
  rememberMembers,
  parseProcessList,
  sessionMembers,
  systemProcesses,
  type ProcessRow
} from '@src/main/adapters/node-pty/session'

const LEADER = 300
const SELF = 100

describe('Prozessliste lesen', () => {
  it('liest PID, Elternprozess, Gruppe und Sitzung; unlesbare Zeilen fallen weg', () => {
    const text = ['    1     0     1     1', '  300   100   300   300', 'kaputt', '', '  301   300   300   300'].join(
      '\n'
    )
    expect(parseProcessList(text)).toEqual([
      { pid: 1, parent: 0, group: 1, session: 1 },
      { pid: 300, parent: 100, group: 300, session: 300 },
      { pid: 301, parent: 300, group: 300, session: 300 }
    ])
  })

  it('eine Sitzung 0 (so meldet sie macOS) oder ohne Zahl zählt als unbekannt', () => {
    expect(parseProcessList('300 100 300 0\n301 300 300 -')).toEqual([
      { pid: 300, parent: 100, group: 300 },
      { pid: 301, parent: 300, group: 300 }
    ])
  })
})

describe('Prozesse der Sitzung', () => {
  const rows: ProcessRow[] = [
    { pid: 1, parent: 0, group: 1, session: 1 },
    { pid: SELF, parent: 1, group: SELF, session: SELF },
    { pid: LEADER, parent: SELF, group: LEADER, session: LEADER },
    // Kind in der Gruppe des Terminals
    { pid: 301, parent: LEADER, group: LEADER, session: LEADER },
    // Hintergrund-Job in eigener Gruppe, schon verwaist
    { pid: 302, parent: 1, group: 302, session: LEADER },
    // hat sich mit eigener Sitzung gelöst, ist aber Nachfahre
    { pid: 303, parent: 301, group: 303, session: 303 },
    { pid: 304, parent: 303, group: 303, session: 303 },
    // fremd
    { pid: 400, parent: 1, group: 400, session: 400 }
  ]

  it('Sitzung, Gruppe des Terminals und Nachfahren gehören dazu; Fremde, die App und PID 1 nicht', () => {
    expect(sessionMembers(rows, LEADER, SELF).sort((a, b) => a - b)).toEqual([LEADER, 301, 302, 303, 304])
  })

  it('ohne Sitzung in der Liste (macOS) tragen Gruppe und Nachfahren', () => {
    const mac = rows.map(({ session: _session, ...row }) => row)
    expect(sessionMembers(mac, LEADER, SELF).sort((a, b) => a - b)).toEqual([LEADER, 301, 303, 304])
  })

  it('die App gehört nie dazu, auch wenn sie in der Gruppe stünde', () => {
    const odd: ProcessRow[] = [{ pid: SELF, parent: 1, group: LEADER }]
    expect(sessionMembers(odd, LEADER, SELF)).toEqual([])
  })

  it('nach dem Ende: bekannte Prozesse, ihre Gruppen und Nachfahren zählen, eine neu vergebene PID des Terminals nicht', () => {
    const after: ProcessRow[] = [
      { pid: LEADER, parent: 1, group: 900, session: 900 },
      { pid: 303, parent: 1, group: 303, session: 303 },
      { pid: 305, parent: 1, group: 303, session: 303 },
      { pid: 306, parent: 303, group: 306, session: 306 }
    ]
    const members = sessionMembers(after, LEADER, SELF, new Set([303]))
    expect(members.sort((a, b) => a - b)).toEqual([303, 305, 306])
  })

  it('Gruppen: die des Terminals und die der Mitglieder, nie 0 oder 1', () => {
    const withLow: ProcessRow[] = [
      ...rows,
      { pid: 500, parent: LEADER, group: 1 },
      { pid: 501, parent: LEADER, group: 0 }
    ]
    expect(groupsOf(withLow, [LEADER, 301, 302, 303, 500, 501], LEADER)).toEqual([LEADER, 302, 303])
  })
})

describe('Prozesse des Systems', () => {
  it('fragt ps nach PID, Elternprozess, Gruppe und Sitzung, mit Frist', async () => {
    const run = vi.fn(
      (
        _file: string,
        _args: string[],
        _options: { timeout: number },
        done: (error: Error | null, stdout: string) => void
      ) => done(null, '300 100 300 300\n')
    )
    const log = { error: vi.fn() }
    await expect(systemProcesses(log, run).list()).resolves.toEqual([
      { pid: 300, parent: 100, group: 300, session: 300 }
    ])
    expect(run).toHaveBeenCalledWith(
      'ps',
      ['-A', '-o', 'pid=,ppid=,pgid=,sess='],
      { timeout: 1_000 },
      expect.any(Function)
    )
    expect(log.error).not.toHaveBeenCalled()
  })

  it('scheitert ps, ist die Liste leer und der Fehler steht im Protokoll', async () => {
    const log = { error: vi.fn() }
    const failed = systemProcesses(log, (_file, _args, _options, done) => done(new Error('ENOENT'), ''))
    await expect(failed.list()).resolves.toEqual([])
    expect(log.error).toHaveBeenCalledWith('Prozesse der Sitzung lesen', expect.any(Error))
  })

  it('listNow fragt ps synchron, mit Frist 500 ms', () => {
    const runNow = vi.fn(
      (_file: string, _args: string[], _options: { timeout: number; encoding: 'utf8' }) => '300 100 300 300\n'
    )
    const log = { error: vi.fn() }
    expect(systemProcesses(log, undefined, runNow).listNow()).toEqual([
      { pid: 300, parent: 100, group: 300, session: 300 }
    ])
    expect(runNow).toHaveBeenCalledWith('ps', ['-A', '-o', 'pid=,ppid=,pgid=,sess='], {
      timeout: 500,
      encoding: 'utf8'
    })
    expect(log.error).not.toHaveBeenCalled()
  })

  it('scheitert ps in listNow (auch nach der Frist), ist die Liste leer und der Fehler steht im Protokoll', () => {
    const log = { error: vi.fn() }
    const failed = systemProcesses(log, undefined, () => {
      throw new Error('ETIMEDOUT')
    })
    expect(failed.listNow()).toEqual([])
    expect(log.error).toHaveBeenCalledWith('Prozesse der Sitzung lesen', expect.any(Error))
  })

  it('ein Signal an einen Prozess, den es nicht gibt, wirft nicht', () => {
    expect(() => systemProcesses({ error: vi.fn() }).signal(2_147_483_646, 'SIGHUP')).not.toThrow()
  })
})

describe('Sitzungen beim Beenden der App hart beenden', () => {
  /** Falsche Prozesse: eine Liste für `listNow` und was an Signalen ankam. */
  function fakeProcesses(rows: ProcessRow[]) {
    const signals: Array<[number, string]> = []
    const lists = { async: 0, now: 0 }
    return {
      signals,
      lists,
      processes: {
        list: () => (lists.async++, Promise.resolve(rows)),
        listNow: () => (lists.now++, rows),
        signal: (pid: number, signal: string) => void signals.push([pid, signal])
      }
    }
  }

  const living: ProcessRow[] = [
    { pid: 1, parent: 0, group: 1, session: 1 },
    { pid: SELF, parent: 1, group: SELF, session: SELF },
    { pid: LEADER, parent: SELF, group: LEADER, session: LEADER },
    { pid: 301, parent: LEADER, group: LEADER, session: LEADER },
    // Hintergrund-Job in eigener Gruppe, ignoriert SIGHUP
    { pid: 302, parent: LEADER, group: 302, session: LEADER },
    // fremd
    { pid: 400, parent: 1, group: 400, session: 400 }
  ]

  it('lebt das Terminal: eine synchrone Liste, dann SIGKILL an die Gruppen und jeden Prozess der Sitzung, kein SIGHUP', () => {
    const fake = fakeProcesses(living)
    killSessionsNow([{ leader: LEADER, living: true, known: new Set() }], SELF, fake.processes)
    expect(fake.lists).toEqual({ async: 0, now: 1 })
    expect(fake.signals).toEqual([
      [-LEADER, 'SIGKILL'],
      [-302, 'SIGKILL'],
      [LEADER, 'SIGKILL'],
      [301, 'SIGKILL'],
      [302, 'SIGKILL']
    ])
  })

  it('läuft force noch: die vorher gesehenen Prozesse und ihre Nachfahren, keine Gruppe nur wegen der PID des Terminals', () => {
    const after: ProcessRow[] = [
      { pid: 1, parent: 0, group: 1, session: 1 },
      // macOS: keine Sitzung in der Liste
      { pid: 302, parent: 1, group: 302 },
      { pid: 303, parent: 302, group: 302 },
      { pid: 400, parent: 1, group: 400 }
    ]
    const fake = fakeProcesses(after)
    killSessionsNow([{ leader: LEADER, living: false, known: new Set([301, 302]) }], SELF, fake.processes)
    expect(fake.signals).toEqual([
      [-302, 'SIGKILL'],
      [302, 'SIGKILL'],
      [303, 'SIGKILL']
    ])
  })

  it('ohne lesbare Liste geht SIGKILL an die Gruppe jedes lebenden Terminals; die App und Fremde bleiben', () => {
    const fake = fakeProcesses([])
    killSessionsNow(
      [
        { leader: LEADER, living: true, known: new Set() },
        { leader: 700, living: false, known: new Set() }
      ],
      SELF,
      fake.processes
    )
    expect(fake.lists.now).toBe(1)
    expect(fake.signals).toEqual([[-LEADER, 'SIGKILL']])
  })

  it('rememberMembers merkt sich die Prozesse jeder Sitzung ohne das Terminal selbst; kein Signal', () => {
    const fake = fakeProcesses(living)
    const owing = { leader: LEADER, living: true, known: new Set([900]) }
    rememberMembers([owing], SELF, fake.processes)
    expect([...owing.known].sort((a, b) => a - b)).toEqual([301, 302, 900])
    expect(fake.lists).toEqual({ async: 0, now: 1 })
    expect(fake.signals).toEqual([])
  })

  it('mehrere Sitzungen: eine Liste für alle', () => {
    const fake = fakeProcesses(living)
    killSessionsNow(
      [
        { leader: LEADER, living: true, known: new Set() },
        { leader: 400, living: true, known: new Set() }
      ],
      SELF,
      fake.processes
    )
    expect(fake.lists.now).toBe(1)
    expect(fake.signals).toContainEqual([400, 'SIGKILL'])
    expect(fake.signals).not.toContainEqual([SELF, 'SIGKILL'])
    expect(fake.signals).not.toContainEqual([1, 'SIGKILL'])
  })
})
