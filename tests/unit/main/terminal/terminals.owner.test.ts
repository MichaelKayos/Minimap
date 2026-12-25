import type { WindowConnection as Page } from '@src/main/ports/connection'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkedAttachId } from '@src/main/adapters/claude-cli'
import { terminal } from '@src/shared/contract/terminal'
import { fakePtyPort } from '../../../fakes/pty'
import { createTerminals, type Terminals } from '@src/main/terminal/terminals'
import { sid } from '@tests/fakes/session-id'
import { fakePage } from '@tests/fakes/connection'
import {
  type Current,
  type Scopes,
  attachVia,
  attached,
  disposeTerminals,
  log,
  notAttached,
  pageId,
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

const attachTerminal = attachVia(
  (next) => (current = next),
  () => terminals
)

describe('Wem ein Terminal gehört', () => {
  it('jede Session höchstens einmal: dasselbe Fenster bekommt true, ein anderes false, ohne zweiten Prozess', async () => {
    const ptys = fakePtyPort()
    const owner = window()
    const other = window()
    const session = { id: sid('besitz-test'), attachId: checkedAttachId('abc'), cwd: '' }
    expect(await attachTerminal(platform, session, { cols: 80, rows: 24 }, owner, ptys.port, log)).toEqual(attached)
    expect(await attachTerminal(platform, session, { cols: 80, rows: 24 }, owner, ptys.port, log)).toEqual(attached)
    expect(await attachTerminal(platform, session, { cols: 80, rows: 24 }, other, ptys.port, log)).toEqual(notAttached)
    expect(ptys.spawned).toHaveLength(1)
    // Das Beenden trifft nur die Nachkommen von `claude attach`, nie den Hintergrunddienst (entschieden 2026-12-10).
    expect(ptys.last().request.tree).toBe('descendants')
    expect(terminals.terminalOwner(sid('besitz-test'))).toBe(owner)
    scopes.endScopeOf(owner)
    expect(terminals.terminalOwner(sid('besitz-test'))).toBeUndefined()
  })

  it('zwei Objekte mit derselben id sind ein Besitzer (architecture/40)', async () => {
    const ptys = fakePtyPort()
    const owner = window()
    // Wie eine Hülle, die ein Host je Aufruf neu baut: anderes Objekt, dieselbe Seite.
    const same = { ...owner }
    const session = { id: sid('gleiche-id-test'), attachId: checkedAttachId('abc'), cwd: '' }
    expect(await attachTerminal(platform, session, { cols: 80, rows: 24 }, owner, ptys.port, log)).toEqual(attached)
    expect(await attachTerminal(platform, session, { cols: 80, rows: 24 }, same, ptys.port, log)).toEqual(attached)
    terminals.write({ kind: 'session', sessionId: sid('gleiche-id-test') }, 'eigen', same)
    terminals.resize({ kind: 'session', sessionId: sid('gleiche-id-test') }, { cols: 100, rows: 30 }, same)

    expect(ptys.spawned).toHaveLength(1)
    expect(ptys.last().written).toEqual(['eigen'])
    expect(ptys.last().resized).toEqual([[100, 30]])
    scopes.endScopeOf(owner)
    expect(terminals.terminalOwner(sid('gleiche-id-test'))).toBeUndefined()
  })

  it('Tippen und Größe aus einem fremden Fenster gehen ins Leere', async () => {
    const ptys = fakePtyPort()
    const owner = window()
    const other = window()
    await attachTerminal(
      platform,
      { id: sid('fremd-test'), attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 },
      owner,
      ptys.port,
      log
    )

    terminals.write({ kind: 'session', sessionId: sid('fremd-test') }, 'fremd', other)
    terminals.resize({ kind: 'session', sessionId: sid('fremd-test') }, { cols: 10, rows: 5 }, other)
    terminals.write({ kind: 'session', sessionId: sid('fremd-test') }, 'eigen', owner)
    terminals.resize({ kind: 'session', sessionId: sid('fremd-test') }, { cols: 100, rows: 30 }, owner)
    // Ohne Terminal geht es ebenso ins Leere, ohne zu werfen.
    terminals.write({ kind: 'session', sessionId: sid('gibt-es-nicht') }, 'x', owner)

    expect(ptys.last().written).toEqual(['eigen'])
    expect(ptys.last().resized).toEqual([[100, 30]])
    scopes.endScopeOf(owner)
  })

  it('Ausgabe geht nur an das eigene Fenster, das Ende meldet den Exit-Code und gibt die Session frei', async () => {
    const ptys = fakePtyPort()
    const owner = window()
    const changes: Array<string | undefined> = []
    const listening = terminals.onAttachmentsChanged((exitedId) => changes.push(exitedId))
    try {
      await attachTerminal(
        platform,
        { id: sid('ende-test'), attachId: checkedAttachId('abc'), cwd: '' },
        { cols: 80, rows: 24 },
        owner,
        ptys.port,
        log
      )
      ptys.last().output('Hallo')
      ptys.last().exit({ code: 3 })

      expect(owner.send.mock.calls).toEqual([
        [terminal.data.channel, { terminalId: expect.any(String), phase: 'live', data: 'Hallo' }],
        [
          terminal.exit.channel,
          {
            terminalId: expect.any(String),
            kind: 'attach',
            sessionId: 'ende-test',
            exit: { kind: 'exited', code: 3, beforeOutput: false, killed: false }
          }
        ]
      ])
      // Erst geöffnet, dann von selbst beendet: mit der ID.
      expect(changes).toEqual([undefined, 'ende-test'])
      expect(terminals.isAttached(sid('ende-test'))).toBe(false)
      expect(terminals.hasTerminalWork(sid('ende-test'))).toBe(false)
      // Danach darf ein anderes Fenster sie öffnen.
      const other = window()
      expect(
        await attachTerminal(
          platform,
          { id: sid('ende-test'), attachId: checkedAttachId('abc'), cwd: '' },
          { cols: 80, rows: 24 },
          other,
          fakePtyPort().port,
          log
        )
      ).toEqual(attached)
      scopes.endScopeOf(other)
    } finally {
      listening.dispose()
    }
  })

  it('ein Prozess, den die App schon getrennt hat, meldet weder Ausgabe noch Ende', async () => {
    const ptys = fakePtyPort()
    const owner = window()
    await attachTerminal(
      platform,
      { id: sid('getrennt-test'), attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 },
      owner,
      ptys.port,
      log
    )
    const closed = terminals.closeTerminal(sid('getrennt-test'))
    // Die App sagt dem Fenster selbst, dass das Terminal zum Beenden ging.
    expect(owner.send.mock.calls).toEqual([
      [
        terminal.exit.channel,
        {
          terminalId: expect.any(String),
          kind: 'attach',
          sessionId: 'getrennt-test',
          exit: { kind: 'exited', code: 0, beforeOutput: false, killed: true },
          stopping: true
        }
      ]
    ])
    ptys.last().output('spät')
    ptys.last().exit({ code: 1 })
    await closed
    expect(owner.send.mock.calls).toHaveLength(1)
    expect(terminals.hasTerminalWork(sid('getrennt-test'))).toBe(false)
  })

  it('endet der Prozess sofort auf hangup, meldet das Schließen dem Fenster trotzdem das Beenden', async () => {
    const ptys = fakePtyPort({ onKill: (pty) => pty.exit() })
    const owner = window()
    const changes: Array<string | undefined> = []
    const listening = terminals.onAttachmentsChanged((exitedId) => changes.push(exitedId))
    try {
      await attachTerminal(
        platform,
        { id: sid('sofort-test'), attachId: checkedAttachId('abc'), cwd: '' },
        { cols: 80, rows: 24 },
        owner,
        ptys.port,
        log
      )
      await terminals.closeTerminal(sid('sofort-test'))

      expect(owner.send.mock.calls).toEqual([
        [
          terminal.exit.channel,
          {
            terminalId: expect.any(String),
            kind: 'attach',
            sessionId: 'sofort-test',
            exit: { kind: 'exited', code: 0, beforeOutput: false, killed: true },
            stopping: true
          }
        ]
      ])
      expect(changes).toEqual([undefined, undefined])
      expect(terminals.hasTerminalWork(sid('sofort-test'))).toBe(false)
    } finally {
      listening.dispose()
    }
  })

  it('nach dispose hört der Zuhörer nichts mehr; ein späterer bleibt vom alten Abbau unberührt (architecture/81)', async () => {
    const ptys = fakePtyPort()
    const owner = window()
    const before: Array<string | undefined> = []
    const after: Array<string | undefined> = []
    const old = terminals.onAttachmentsChanged((exitedId) => before.push(exitedId))
    old.dispose()
    await attachTerminal(
      platform,
      { id: sid('abgebaut-test'), attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 },
      owner,
      ptys.port,
      log
    )
    ptys.last().exit({ code: 0 })
    expect(before).toEqual([])

    const listening = terminals.onAttachmentsChanged((exitedId) => after.push(exitedId))
    try {
      // Ein zweites `dispose` des alten nimmt den neuen nicht ab.
      old.dispose()
      await attachTerminal(
        platform,
        { id: sid('abgebaut-test'), attachId: checkedAttachId('abc'), cwd: '' },
        { cols: 80, rows: 24 },
        owner,
        ptys.port,
        log
      )
      ptys.last().exit({ code: 0 })
      expect(after).toEqual([undefined, 'abgebaut-test'])
      expect(before).toEqual([])
    } finally {
      listening.dispose()
      scopes.endScopeOf(owner)
    }
  })
})

describe('Ein Prozess, der das Beenden überlebt (terminal/24)', () => {
  const owner = (): Page => fakePage(pageId())
  const session = (id: string) => ({ id: sid(id), attachId: checkedAttachId('abc'), cwd: '' })

  it('ein Anhängen während des Endens und `terminalsEnded` warten bis zum Ende', async () => {
    vi.useFakeTimers()
    const ptys = fakePtyPort()
    const window = owner()
    try {
      await attachTerminal(platform, session('neben-test'), { cols: 80, rows: 24 }, window, ptys.port, log)
      void terminals.closeTerminal(sid('neben-test')).catch(() => {})
      const attaching = attachTerminal(platform, session('neben-test'), { cols: 80, rows: 24 }, window, ptys.port, log)
      expect(ptys.spawned).toHaveLength(1)
      let ended = false
      void terminals.terminalsEnded(sid('neben-test')).then(() => (ended = true))
      await vi.advanceTimersByTimeAsync(1_000)
      expect(ended).toBe(false)
      ptys.last().exit()
      await vi.advanceTimersByTimeAsync(0)
      expect(ended).toBe(true)
      await expect(attaching).resolves.toEqual(attached)
      expect(ptys.spawned).toHaveLength(2)
      scopes.endScopeOf(window)
    } finally {
      vi.useRealTimers()
    }
  })

  it('nach /clear: Die Kachel baut das alte Terminal ab, das Anhängen der neuen ID wartet auf sein Ende (terminal/28)', async () => {
    vi.useFakeTimers()
    const ptys = fakePtyPort()
    const window = owner()
    try {
      await attachTerminal(platform, session('clear-alt'), { cols: 80, rows: 24 }, window, ptys.port, log)
      terminals.close({ kind: 'session', sessionId: sid('clear-alt') }, owner(), sid('clear-neu'))
      expect(ptys.last().kills).toEqual([])
      terminals.close({ kind: 'session', sessionId: sid('clear-alt') }, window, sid('clear-neu'))
      expect(ptys.last().kills).toEqual(['hangup'])
      expect(terminals.isAttached(sid('clear-alt'))).toBe(false)
      expect(terminals.hasTerminalWork(sid('clear-neu'))).toBe(true)
      const attaching = attachTerminal(platform, session('clear-neu'), { cols: 80, rows: 24 }, window, ptys.port, log)
      await vi.advanceTimersByTimeAsync(0)
      expect(ptys.spawned).toHaveLength(1)
      ptys.last().exit()
      await terminals.terminalsEnded(sid('clear-neu'))
      await expect(attaching).resolves.toEqual(attached)
      expect(ptys.spawned).toHaveLength(2)
      expect(terminals.hasTerminalWork(sid('clear-alt'))).toBe(false)
      scopes.endScopeOf(window)
    } finally {
      vi.useRealTimers()
    }
  })

  it('zeigt nach dem Trennen keine zurückgehaltene Ausgabe mehr', async () => {
    vi.useFakeTimers()
    const ptys = fakePtyPort()
    const holding = { claudeTerminal: () => ({ file: 'zsh', args: [], env: {}, startMarker: 'MARKE' }) }
    const page = window()
    try {
      await attachTerminal(holding, session('zeitgeber-test'), { cols: 80, rows: 24 }, page, ptys.port, log)
      ptys.last().output('Startdateien der Shell')
      void terminals.closeTerminal(sid('zeitgeber-test')).catch(() => {})
      await vi.advanceTimersByTimeAsync(11_000)
      expect(page.send).not.toHaveBeenCalledWith(terminal.data.channel, expect.anything())
      ptys.last().exit()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('Starts in Worktrees halten das Anhängen auf (worktree-management/08)', () => {
  /** Eigene Terminals mit den Worktrees von `/repo`, wie der Zusammenbau sie reicht. */
  let withWorktrees: Terminals
  beforeEach(() => {
    withWorktrees = createTerminals({
      attachSession: ({ attachId }) => platform.claudeTerminal(['attach', attachId!]),
      pty: fakePtyPort().port,
      log,
      scopeOf: scopes.scopeOf,
      worktreeRootsOf: (environment) => (environment === '/repo' ? ['/repo.worktrees/x'] : [])
    })
  })

  /** Hängt an und meldet, ob schon nachgeschlagen wurde (also kein Start mehr aufhält). */
  function attachFrom(environment: string, owner: Page) {
    const looked = { up: false }
    void withWorktrees.attachSession(sid('s'), { cols: 80, rows: 24 }, owner, {
      environment,
      lookUp: async () => {
        looked.up = true
        return undefined
      },
      check: async () => false
    })
    return looked
  }

  it('ein Start im Worktree eines anderen Fensters hält das Anhängen im Hauptordner auf', async () => {
    const starter = { ...fakePage(pageId()), isClosed: () => false } as unknown as Page
    const done = withWorktrees.beginStart(starter, '/repo.worktrees/x', 'posix')
    const looked = attachFrom('/repo', { ...fakePage(pageId()), isClosed: () => false } as unknown as Page)
    await settle()
    expect(looked.up).toBe(false)
    done()
    await settle()
    expect(looked.up).toBe(true)
  })

  it('und umgekehrt: ein Start im Hauptordner hält das Anhängen im Worktree auf', async () => {
    const starter = { ...fakePage(pageId()), isClosed: () => false } as unknown as Page
    const done = withWorktrees.beginStart(starter, '/repo', 'posix')
    const looked = attachFrom('/repo.worktrees/x', { ...fakePage(pageId()), isClosed: () => false } as unknown as Page)
    await settle()
    expect(looked.up).toBe(false)
    done()
    await settle()
    expect(looked.up).toBe(true)
  })

  it('ein Start in einer fremden Umgebung hält nicht auf', async () => {
    const starter = { ...fakePage(pageId()), isClosed: () => false } as unknown as Page
    const done = withWorktrees.beginStart(starter, '/anderswo', 'posix')
    const looked = attachFrom('/repo', { ...fakePage(pageId()), isClosed: () => false } as unknown as Page)
    await settle()
    expect(looked.up).toBe(true)
    done()
  })
})

describe('Ein Start in einem neuen Worktree hält das Anhängen an dessen Ort auf (worktree-management/04)', () => {
  it('nennt offene Starts je Ordner: der vorhandene Worktree ja, der Ort eines neuen nur für sich (worktree-management/11)', () => {
    const starter = { ...fakePage(pageId()), isClosed: () => false } as unknown as Page
    const existing = terminals.beginStart(starter, '/repo', 'posix', ['/repo.worktrees/a'])
    const fresh = terminals.beginStart(starter, '/repo', 'posix', ['/repo.worktrees'])
    expect(terminals.isStartingIn('/repo.worktrees/a')).toBe(true)
    expect(terminals.isStartingIn('/repo.worktrees/b')).toBe(false)
    expect(terminals.isStartingIn('/repo')).toBe(false)
    existing()
    expect(terminals.isStartingIn('/repo.worktrees/a')).toBe(false)
    expect(terminals.isStartingIn('/repo.worktrees')).toBe(true)
    fresh()
    expect(terminals.isStartingIn('/repo.worktrees')).toBe(false)
  })

  it('der Ort des neuen Worktrees zählt mit, bevor Git ihn nennt', async () => {
    const starter = { ...fakePage(pageId()), isClosed: () => false } as unknown as Page
    const done = terminals.beginStart(starter, '/anderswo', 'posix', ['/repo.worktrees'])
    const looked = { up: false }
    void terminals.attachSession(
      sid('s'),
      { cols: 80, rows: 24 },
      { ...fakePage(pageId()), isClosed: () => false } as unknown as Page,
      {
        environment: '/repo.worktrees/session-7f3a',
        lookUp: async () => {
          looked.up = true
          return undefined
        },
        check: async () => false
      }
    )
    await settle()
    expect(looked.up).toBe(false)
    done()
    await settle()
    expect(looked.up).toBe(true)
  })
})
