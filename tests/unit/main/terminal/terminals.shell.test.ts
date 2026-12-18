import type { WindowConnection as Page } from '@src/main/ports/connection'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakePtyPort } from '../../../fakes/pty'
import { type Terminals } from '@src/main/terminal/terminals'
import { RECONNECT_WITHIN_MS } from '@src/shared/terminal/terminal-lifecycle'
import type { PtyPort } from '@src/main/ports/pty'
import { sid } from '@tests/fakes/session-id'
import {
  type Current,
  type Scopes,
  disposeTerminals,
  log,
  platform,
  settle,
  terminalsFor,
  window
} from './terminals.testutil'

let current: Current
let terminals: Terminals
let scopes: Scopes

beforeEach(() => {
  current = { platform, port: fakePtyPort().port, log }
  ;({ terminals, scopes } = terminalsFor(() => current))
})

afterEach(() => disposeTerminals(scopes))

describe('Shell: ein Terminal ohne Claude im Fenster (terminal/42)', () => {
  const command = { file: '/bin/zsh', args: ['-l'], env: { TERM: 'xterm-256color', LANG: undefined }, name: 'zsh' }
  const size = { cols: 80, rows: 24 }

  /** Öffnet die Shell mit dem Port des Falls. */
  function openShell(owner: Page, shellId: string, port: PtyPort): void {
    current = { platform, port, log }
    terminals.openShell(owner, shellId, size, { command, cwd: '/projekt' })
  }

  const page = window

  it('startet den Befehl der Plattform im Ordner, ohne Filter, und meldet keine Session', () => {
    const ptys = fakePtyPort()
    const owner = page()
    const changed = vi.fn()
    const listening = terminals.onAttachmentsChanged(changed)
    try {
      openShell(owner, 'a', ptys.port)
      expect(ptys.last().request).toEqual({
        file: '/bin/zsh',
        args: ['-l'],
        cwd: '/projekt',
        env: { TERM: 'xterm-256color' },
        cols: 80,
        rows: 24,
        // Eine Shell beendet alles am Terminal (terminal/25).
        tree: 'session'
      })
      ptys.last().output('Last login\r\n% ')
      expect(owner.send).toHaveBeenCalledWith('terminal.data', {
        terminalId: expect.any(String),
        phase: 'live',
        data: 'Last login\r\n% '
      })
      ptys.last().exit({ code: 2 })
      expect(owner.send).toHaveBeenCalledWith('terminal.exit', {
        terminalId: expect.any(String),
        kind: 'shell',
        exit: { kind: 'exited', code: 2, beforeOutput: false, killed: false }
      })
      expect(changed).not.toHaveBeenCalled()
    } finally {
      listening.dispose()
    }
  })

  it('Tippen und Größe erreichen die PTY auch nach anderen Ereignissen, nur aus dem eigenen Fenster', () => {
    const ptys = fakePtyPort()
    const owner = page()
    openShell(owner, 'b', ptys.port)
    const shell = ptys.last()
    // Ein fremdes Ereignis des Lebenszyklus: Die PTY der Shell bleibt bekannt.
    terminals.close({ kind: 'session', sessionId: sid('keine-session') }, owner)
    terminals.write({ kind: 'shell', shellId: 'b' }, 'ls\r', owner)
    terminals.write({ kind: 'shell', shellId: 'b' }, 'fremd', page())
    terminals.resize({ kind: 'shell', shellId: 'b' }, { cols: 100, rows: 30 }, owner)
    terminals.resize({ kind: 'shell', shellId: 'b' }, { cols: 10, rows: 3 }, page())
    expect(shell.written).toEqual(['ls\r'])
    expect(shell.resized).toEqual([[100, 30]])
    expect(terminals.isAttached(sid('b'))).toBe(false)
  })

  it('Flusskontrolle: über 100 000 unbestätigten Zeichen hält die PTY an, Bestätigungen des eigenen Fensters lassen sie weiterlesen', () => {
    const ptys = fakePtyPort()
    const owner = page()
    openShell(owner, 'f', ptys.port)
    const shell = ptys.last()
    shell.output('y\r\n'.repeat(30_000))
    expect(shell.paused).toBe(false)
    shell.output('y\r\n'.repeat(10_000))
    expect(shell.paused).toBe(true)
    // Ein fremdes Fenster bestätigt nichts für diese Shell.
    terminals.ack({ kind: 'shell', shellId: 'f' }, 120_000, page())
    expect(shell.paused).toBe(true)
    terminals.ack({ kind: 'shell', shellId: 'f' }, 100_000, owner)
    expect(shell.paused).toBe(true)
    terminals.ack({ kind: 'shell', shellId: 'f' }, 16_000, owner)
    expect(shell.flow).toEqual(['pause', 'resume'])
  })

  it('eine angehaltene Shell endet mit dem Bereich des Fensters: Sie liest vor dem hangup weiter', () => {
    const ptys = fakePtyPort()
    const owner = page()
    openShell(owner, 'g', ptys.port)
    const shell = ptys.last()
    shell.output('x'.repeat(100_001))
    expect(shell.paused).toBe(true)
    scopes.endScopeOf(owner)
    expect(shell.kills).toEqual(['hangup'])
    expect(shell.flow).toEqual(['pause', 'resume'])
    shell.exit({ killed: true })
  })

  it('öffnet das Fenster eine angehaltene Shell erneut, liest sie weiter: Das alte Terminal bestätigt nichts mehr', () => {
    const ptys = fakePtyPort()
    const owner = page()
    openShell(owner, 'h', ptys.port)
    const shell = ptys.last()
    shell.output('x'.repeat(100_001))
    expect(shell.paused).toBe(true)
    openShell(owner, 'h', ptys.port)
    expect(ptys.spawned).toHaveLength(1)
    expect(shell.flow).toEqual(['pause', 'resume'])
    // Die alten Zeichen zählen nicht mehr: Erst über 100 000 neuen hält sie wieder an.
    shell.output('y'.repeat(100_000))
    expect(shell.paused).toBe(false)
  })

  it('dieselbe Nummer im selben Fenster startet keinen zweiten Prozess', () => {
    const ptys = fakePtyPort()
    const owner = page()
    openShell(owner, 'c', ptys.port)
    openShell(owner, 'c', ptys.port)
    expect(ptys.spawned).toHaveLength(1)
  })

  it('endet mit dem Bereich des Fensters: hangup, und das Beenden der App wartet auf ihr Ende', async () => {
    const ptys = fakePtyPort()
    const owner = page()
    openShell(owner, 'd', ptys.port)
    const shell = ptys.last()
    shell.start()
    await settle()
    // Andere Fälle dieser Datei lassen endende Prozesse zurück.
    const before = terminals.pendingTerminalExits().length
    scopes.endScopeOf(owner)
    expect(shell.kills).toEqual(['hangup'])
    const pending = terminals.pendingTerminalExits()
    expect(pending).toHaveLength(before + 1)
    shell.output('logout')
    expect(owner.send).not.toHaveBeenCalledWith('terminal.data', expect.anything())
    shell.exit({ killed: true })
    await expect(pending.at(-1)).resolves.toBeUndefined()
    expect(owner.send).not.toHaveBeenCalledWith('terminal.exit', expect.anything())
    expect(terminals.pendingTerminalExits()).toHaveLength(before)
  })
  it('Schließen (terminal/43): hangup an die offene Shell, nur aus ihrem Fenster; ihr Ende meldet niemandem etwas, das Beenden der App wartet darauf', async () => {
    const ptys = fakePtyPort()
    const owner = page()
    openShell(owner, 'k', ptys.port)
    const shell = ptys.last()
    shell.start()
    await settle()
    const before = terminals.pendingTerminalExits().length
    terminals.close({ kind: 'shell', shellId: 'k' }, page())
    expect(shell.kills).toEqual([])
    terminals.close({ kind: 'shell', shellId: 'k' }, owner)
    // Den ganzen Prozessbaum beendet der Adapter ab diesem ersten Kill (ADR 0018, terminal/25).
    expect(shell.kills).toEqual(['hangup'])
    const pending = terminals.pendingTerminalExits()
    expect(pending).toHaveLength(before + 1)
    terminals.write({ kind: 'shell', shellId: 'k' }, 'ls\r', owner)
    expect(shell.written).toEqual([])
    shell.exit({ killed: true })
    await expect(pending.at(-1)).resolves.toBeUndefined()
    expect(owner.send).not.toHaveBeenCalledWith('terminal.exit', expect.anything())
    expect(terminals.shellsOf(owner)).toEqual([])
  })

  it('Schließen einer beendeten Shell vergisst sie, ohne Kill; dieselbe Nummer startet danach neu (terminal/43)', () => {
    const ptys = fakePtyPort()
    const owner = page()
    openShell(owner, 'l', ptys.port)
    const shell = ptys.last()
    shell.exit({ code: 1 })
    expect(terminals.shellsOf(owner)).toEqual([
      { shellId: 'l', terminalId: expect.any(String), shell: 'zsh', folder: '/projekt', ended: true }
    ])
    terminals.close({ kind: 'shell', shellId: 'l' }, owner)
    expect(shell.kills).toEqual([])
    expect(terminals.shellsOf(owner)).toEqual([])
    openShell(owner, 'l', ptys.port)
    expect(ptys.spawned).toHaveLength(2)
  })

  it('nach dem Schließen oder Absturz startet dieselbe Nummer eine neue Shell; die alte spricht nicht mehr hinein', async () => {
    const ptys = fakePtyPort()
    const owner = page()
    openShell(owner, 'e', ptys.port)
    const old = ptys.last()
    old.start()
    await settle()
    scopes.endScopeOf(owner)
    // Dieselbe Nummer, derselbe Besitzer, etwa nach einem Absturz und dem Neuladen danach.
    openShell(owner, 'e', ptys.port)
    expect(ptys.spawned).toHaveLength(2)
    const fresh = ptys.last()
    old.output('logout')
    fresh.output('fake$ ')
    expect(owner.send.mock.calls.filter(([channel]) => channel === 'terminal.data')).toEqual([
      ['terminal.data', { terminalId: expect.any(String), phase: 'live', data: 'fake$ ' }]
    ])
    old.exit({ killed: true })
    expect(owner.send).not.toHaveBeenCalledWith('terminal.exit', expect.anything())
    terminals.write({ kind: 'shell', shellId: 'e' }, 'pwd\r', owner)
    expect(fresh.written).toEqual(['pwd\r'])
    expect(old.written).toEqual([])
  })

  it('läuft ein Programm? Je offener Shell des Fensters, alle zugleich, nur auf Anfrage (terminal/49)', async () => {
    const ptys = fakePtyPort()
    const owner = page()
    const other = page()
    openShell(owner, 'p1', ptys.port)
    const busy = ptys.last()
    openShell(owner, 'p2', ptys.port)
    const idle = ptys.last()
    openShell(owner, 'p3', ptys.port)
    const unknown = ptys.last()
    openShell(other, 'p1', ptys.port)
    const foreign = ptys.last()
    busy.below = [{ pid: 201, command: 'npm run dev' }]
    unknown.below = undefined
    foreign.below = [{ pid: 301, command: 'sleep 600' }]
    expect(busy.treeQueries).toBe(0)

    const programs = await terminals.shellPrograms({ owner })
    expect(programs.map(({ shellId, program, owner: of }) => ({ shellId, program, same: of === owner }))).toEqual([
      { shellId: 'p1', program: { running: true, command: 'npm run dev' }, same: true },
      { shellId: 'p2', program: { running: false }, same: true },
      // Nicht feststellbar: lieber einmal zu viel fragen.
      { shellId: 'p3', program: { running: true }, same: true }
    ])
    expect(idle.treeQueries).toBe(1)
    // Vor dem Schließen oder Beenden zählt, was jetzt läuft: keine junge Antwort des Systemmonitors (terminal/74).
    expect(idle.treeAges).toEqual(['fresh'])
    expect(foreign.treeQueries).toBe(0)

    expect(await terminals.shellPrograms({ owner, shellId: 'p2' })).toEqual([
      { owner, shellId: 'p2', program: { running: false } }
    ])
    const all = await terminals.shellPrograms()
    expect(all.filter(({ owner: of }) => of === owner || of === other)).toHaveLength(4)
  })

  it('mit Zeitgrenze zählt eine Shell, deren Prozesse nicht rechtzeitig feststehen, als laufend (terminal/44)', async () => {
    vi.useFakeTimers()
    try {
      const ptys = fakePtyPort()
      const owner = page()
      openShell(owner, 'l1', ptys.port)
      const slow = ptys.last()
      slow.tree = () => new Promise(() => {})
      openShell(owner, 'l2', ptys.port)
      ptys.last().below = []
      const answer = terminals.shellPrograms({ owner, limitMs: 1500 })
      await vi.advanceTimersByTimeAsync(1500)
      expect((await answer).map(({ shellId, program }) => ({ shellId, program }))).toEqual([
        { shellId: 'l1', program: { running: true } },
        { shellId: 'l2', program: { running: false } }
      ])
    } finally {
      vi.useRealTimers()
    }
  })

  it('eine endende oder beendete Shell fehlt in der Antwort', async () => {
    const ptys = fakePtyPort()
    const owner = page()
    openShell(owner, 'q1', ptys.port)
    ptys.last().below = [{ pid: 401, command: 'vim' }]
    ptys.last().exit({ code: 1 })
    openShell(owner, 'q2', ptys.port)
    const ending = ptys.last()
    ending.below = [{ pid: 401, command: 'vim' }]
    scopes.endScopeOf(owner)
    expect(await terminals.shellPrograms({ owner })).toEqual([])
    expect(ending.treeQueries).toBe(0)
    ending.exit({ killed: true })
  })

  describe('übersteht das Neuladen des Fensters (terminal/48)', () => {
    const data = (owner: { send: ReturnType<typeof vi.fn> }): unknown[] =>
      owner.send.mock.calls.filter(([channel]) => channel === 'terminal.data').map(([, value]) => value)

    it('läuft weiter, hält die Ausgabe ohne Fenster und gibt der neuen Seite den Puffer; kein zweiter Prozess', async () => {
      const ptys = fakePtyPort()
      const owner = page()
      openShell(owner, 'r1', ptys.port)
      const shell = ptys.last()
      shell.start()
      await settle()
      shell.output('% npm run dev\r\n')

      scopes.endScopeOf(owner, 'reload')
      expect(shell.kills).toEqual([])
      shell.output('bereit auf :5173\r\n')
      terminals.write({ kind: 'shell', shellId: 'r1' }, 'verloren', owner)
      expect(data(owner)).toEqual([{ terminalId: expect.any(String), phase: 'live', data: '% npm run dev\r\n' }])

      current = { platform, port: ptys.port, log }
      terminals.openShell(owner, 'r1', { cols: 120, rows: 40 }, { command, cwd: '/anderswo' })
      expect(ptys.spawned).toHaveLength(1)
      expect(shell.resized).toEqual([[120, 40]])
      expect(data(owner).at(-1)).toEqual({
        terminalId: expect.any(String),
        phase: 'replay',
        data: '% npm run dev\r\nbereit auf :5173\r\n'
      })
      terminals.write({ kind: 'shell', shellId: 'r1' }, 'q', owner)
      expect(shell.written).toEqual(['q'])
      shell.output('neu')
      expect(data(owner).at(-1)).toEqual({ terminalId: expect.any(String), phase: 'live', data: 'neu' })
      expect(terminals.shellsOf(owner)).toEqual([
        { shellId: 'r1', terminalId: expect.any(String), shell: 'zsh', folder: '/projekt', ended: false }
      ])
      scopes.endScopeOf(owner)
      expect(shell.kills).toEqual(['hangup'])
      shell.exit({ killed: true })
    })

    it('ohne Fenster hält die Flusskontrolle die PTY nicht an: Ein Dev-Server schreibt weiter', () => {
      const ptys = fakePtyPort()
      const owner = page()
      openShell(owner, 'r2', ptys.port)
      const shell = ptys.last()
      shell.output('x'.repeat(100_001))
      expect(shell.paused).toBe(true)

      scopes.endScopeOf(owner, 'reload')
      expect(shell.paused).toBe(false)
      shell.output('y'.repeat(300_000))
      expect(shell.paused).toBe(false)
      scopes.endScopeOf(owner)
      shell.exit({ killed: true })
    })

    it('kommt binnen 60 s keine Seite zurück, endet sie wie beim Schließen', async () => {
      vi.useFakeTimers()
      try {
        const ptys = fakePtyPort()
        const owner = page()
        openShell(owner, 'r3', ptys.port)
        const shell = ptys.last()
        shell.start()
        await vi.advanceTimersByTimeAsync(0)

        scopes.endScopeOf(owner, 'reload')
        await vi.advanceTimersByTimeAsync(RECONNECT_WITHIN_MS - 1)
        expect(shell.kills).toEqual([])
        await vi.advanceTimersByTimeAsync(1)
        expect(shell.kills).toEqual(['hangup'])
        shell.exit({ killed: true })
        await vi.advanceTimersByTimeAsync(1_000)
        expect(ptys.spawned).toHaveLength(1)
        expect(terminals.shellsOf(owner)).toEqual([])
      } finally {
        vi.useRealTimers()
      }
    })

    it('schließt das Fenster nach dem Neuladen, endet sie sofort, auch bevor die neue Seite sie öffnete', async () => {
      vi.useFakeTimers()
      try {
        const ptys = fakePtyPort()
        const owner = page()
        openShell(owner, 'r4', ptys.port)
        const shell = ptys.last()
        shell.start()
        await vi.advanceTimersByTimeAsync(0)

        scopes.endScopeOf(owner, 'reload')
        scopes.endScopeOf(owner)
        expect(shell.kills).toEqual(['hangup'])
        shell.exit({ killed: true })
        // Die Frist ist mit dem Ende gelöscht: Später geschieht nichts mehr.
        await vi.advanceTimersByTimeAsync(RECONNECT_WITHIN_MS)
        expect(shell.kills).toEqual(['hangup'])
      } finally {
        vi.useRealTimers()
      }
    })

    it('endet sie ohne Fenster von selbst, bekommt die neue Seite erst den Puffer, dann das Ende; vergessen kommt sie nicht wieder', () => {
      const ptys = fakePtyPort()
      const owner = page()
      openShell(owner, 'r5', ptys.port)
      const shell = ptys.last()
      scopes.endScopeOf(owner, 'reload')
      shell.output('Fehler\r\n')
      shell.exit({ code: 1 })
      expect(owner.send).not.toHaveBeenCalledWith('terminal.exit', expect.anything())
      expect(terminals.shellsOf(owner)).toEqual([
        { shellId: 'r5', terminalId: expect.any(String), shell: 'zsh', folder: '/projekt', ended: true }
      ])

      openShell(owner, 'r5', ptys.port)
      expect(ptys.spawned).toHaveLength(1)
      const told = owner.send.mock.calls
        .map(([channel]) => channel)
        .filter((channel) => channel.startsWith('terminal.'))
      expect(told.slice(-2)).toEqual(['terminal.data', 'terminal.exit'])
      expect(data(owner).at(-1)).toEqual({ terminalId: expect.any(String), phase: 'replay', data: 'Fehler\r\n' })

      terminals.close({ kind: 'shell', shellId: 'r5' }, owner)
      expect(terminals.shellsOf(owner)).toEqual([])
    })

    it('merkt sich die Nummer gleicher Titel und den letzten Titel für die neue Seite, nur vom eigenen Fenster (Entscheidung 19)', () => {
      const ptys = fakePtyPort()
      const owner = page()
      const other = page()
      openShell(owner, 'n1', ptys.port)
      ptys.last().output('\x1b]0;vim\x07~\r\n')
      terminals.numberShell(owner, 'n1', 3)
      terminals.numberShell(other, 'n1', 5)
      terminals.numberShell(owner, 'unbekannt', 4)
      terminals.renameShell(owner, 'n1', 'Build')
      terminals.renameShell(other, 'n1', 'Anderes Fenster')
      scopes.endScopeOf(owner, 'reload')
      expect(terminals.shellsOf(owner)).toEqual([
        {
          shellId: 'n1',
          terminalId: expect.any(String),
          shell: 'zsh',
          folder: '/projekt',
          ended: false,
          number: 3,
          title: 'vim',
          name: 'Build'
        }
      ])
      terminals.numberShell(owner, 'n1', 1)
      expect(terminals.shellsOf(owner)[0]?.number).toBe(1)
      scopes.endScopeOf(owner)
      for (const pty of ptys.spawned) pty.exit({ killed: true })
    })

    it('nennt der neuen Seite ihre Shells in der Reihenfolge der Erstellung, keine eines anderen Fensters', () => {
      const ptys = fakePtyPort()
      const owner = page()
      const other = page()
      openShell(owner, '1', ptys.port)
      openShell(other, '1', ptys.port)
      openShell(owner, '2', ptys.port)
      scopes.endScopeOf(owner, 'reload')
      expect(terminals.shellsOf(owner).map(({ shellId }) => shellId)).toEqual(['1', '2'])
      expect(terminals.shellsOf(other).map(({ shellId }) => shellId)).toEqual(['1'])
      scopes.endScopeOf(owner)
      scopes.endScopeOf(other)
      for (const pty of ptys.spawned) pty.exit({ killed: true })
    })
  })
})
