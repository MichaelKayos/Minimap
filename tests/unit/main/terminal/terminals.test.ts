import type { Page } from '@src/main/ports/page'
import { describe, expect, it, vi } from 'vitest'
import { checkedAttachId } from '@src/main/adapters/claude-cli'
import { createWindowScopes } from '@src/main/page/window-scope'
import { collectTimings, type TimedOperation } from '@src/shared/util/timing'
import { terminal } from '@src/shared/contract/terminal'
import { fakePtyPort } from '../../../fakes/pty'
import { createTerminals } from '@src/main/terminal/terminals'
import { RECONNECT_WITHIN_MS } from '@src/shared/terminal/terminal-lifecycle'
import type { PtyPort } from '@src/main/ports/pty'
import type { HostPlatform } from '@src/main/ports/host-platform'
import type { AttachSessionResult } from '@src/shared/terminal'
import { sid } from '@tests/fakes/session-id'
import { fakePage, type FakePage } from '@tests/fakes/page'
import type { SessionId } from '@src/shared/brands'

/** Jede Attrappe einer Seite bekommt ihre eigene `id`: Besitz gilt nach der `id`. */
let lastPageId = 0
const pageId = (): number => ++lastPageId

const platform: Pick<HostPlatform, 'claudeTerminal'> = {
  claudeTerminal: () => ({ file: 'claude', args: [], env: {}, startMarker: null })
}

/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createWindowScopes(vi.fn())

/** Die Ergebnisse von `attachTerminal`. */
const attached: AttachSessionResult = { ok: true, attached: true }
const notAttached: AttachSessionResult = { ok: true, attached: false }
/** Neben einem endenden `claude attach` startet kein neues (sessions/50: Ergebnis statt Ausnahme). */
const busy: AttachSessionResult = {
  ok: false,
  failure: { kind: 'busy', message: 'Die Terminalverbindung ließ sich nicht vollständig trennen.' }
}

/** Das Protokoll, das die Route sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

/** Plattform, Port und Protokoll des laufenden Anhängens: Jeder Fall hat seine, die Terminals gibt es einmal. */
let current: { platform: typeof platform; port: PtyPort; log: Pick<typeof log, 'info'> } = {
  platform,
  port: fakePtyPort().port,
  log
}
/** Die Terminals einmal für die Datei, wie im Zusammenbau. */
const terminals = createTerminals({
  attachSession: (id) => current.platform.claudeTerminal(['attach', id]),
  pty: { ...current.port, spawn: (request) => current.port.spawn(request) },
  log: { info: (...args) => current.log.info(...args) },
  scopeOf: scopes.scopeOf
})
const {
  closeTerminal,
  detachTerminal,
  hasTerminalWork,
  isAttached,
  onAttachmentsChanged,
  resizeTerminal,
  terminalOwner,
  terminalsEnded,
  writeTerminal
} = terminals

/** `attachTerminal` mit der Attrappe des Falls; Plattform, Protokoll und Bereiche hat das Objekt schon. */
function attachTerminal(
  withPlatform: typeof platform,
  session: Parameters<typeof terminals.attachTerminal>[0],
  size: { cols: number; rows: number },
  owner: Page,
  port: PtyPort,
  withLog: Pick<typeof log, 'info'>,
  ..._scopeOf: unknown[]
): AttachSessionResult {
  current = { platform: withPlatform, port, log: withLog }
  return terminals.attachTerminal(session, size, owner)
}

/** Ein Anhängen, das auf seine kurze ID wartet, bis `done` kommt; es hängt selbst nicht an. */
function attachStarting(sessionId: SessionId, owner: Page): () => void {
  let release!: () => void
  const held = new Promise<undefined>((resolve) => (release = () => resolve(undefined)))
  const steps = { lookUp: () => held, check: async () => false as const }
  void terminals.attachSession(sessionId, { cols: 80, rows: 24 }, owner, steps)
  return release
}

/** Lässt laufen, was schon bereit ist. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0))

it('lässt eine Trennung erst nach dem tatsächlichen Terminalende als abgeschlossen gelten', async () => {
  vi.useFakeTimers()
  const sessionId = sid('trennung-test')
  const ptys = fakePtyPort()
  try {
    attachTerminal(
      platform,
      { id: sessionId, attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 },
      { ...fakePage(pageId()), isDestroyed: () => true },
      ptys.port,
      log,
      scopes.scopeOf
    )

    const closed = closeTerminal(sessionId)
    const timedOut = expect(closed).resolves.toEqual({
      kind: 'busy',
      message: expect.stringContaining('nicht vollständig trennen')
    })
    await vi.advanceTimersByTimeAsync(4_000)
    await timedOut
    expect(hasTerminalWork(sessionId)).toBe(true)
    ptys.last().exit()
    await expect(closeTerminal(sessionId)).resolves.toBeUndefined()
    expect(hasTerminalWork(sessionId)).toBe(false)
  } finally {
    vi.useRealTimers()
  }
})

it('schreibt Zeiten des Terminals in die Aufzeichnung, ohne Inhalte', async () => {
  vi.useFakeTimers()
  const recorded: TimedOperation[] = []
  collectTimings((timing) => recorded.push(timing))
  const ptys = fakePtyPort({ onKill: (pty) => pty.exit() })
  const owner = fakePage(pageId())
  try {
    attachTerminal(
      platform,
      { id: sid('zeiten-test'), attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 },
      owner,
      ptys.port,
      log,
      scopes.scopeOf
    )
    ptys.last().output('Inhalt')
    resizeTerminal(sid('zeiten-test'), { cols: 100, rows: 30 }, owner)
    await vi.advanceTimersByTimeAsync(1_000)
    await closeTerminal(sid('zeiten-test'))

    expect(recorded.map(({ operation }) => operation).sort()).toEqual([
      'terminal:first-output',
      'terminal:kill',
      'terminal:resize',
      'terminal:settled'
    ])
    expect(JSON.stringify(recorded)).not.toContain('Inhalt')
  } finally {
    collectTimings(undefined)
    vi.useRealTimers()
  }
})

describe('Trennen: erst hangup, nach 3 s force', () => {
  it('schickt nach 3 s force hinterher', async () => {
    vi.useFakeTimers()
    const ptys = fakePtyPort()
    const owner = fakePage(pageId())
    try {
      attachTerminal(
        platform,
        { id: sid('force-test'), attachId: checkedAttachId('abc'), cwd: '' },
        { cols: 80, rows: 24 },
        owner,
        ptys.port,
        log,
        scopes.scopeOf
      )
      const closed = closeTerminal(sid('force-test')).catch(() => {})
      expect(ptys.last().kills).toEqual(['hangup'])
      await vi.advanceTimersByTimeAsync(2_900)
      expect(ptys.last().kills).toEqual(['hangup'])
      await vi.advanceTimersByTimeAsync(1_100)
      await closed
      expect(ptys.last().kills).toEqual(['hangup', 'force'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('zählt die 3 s erst ab dem Start der PTY', async () => {
    vi.useFakeTimers()
    const ptys = fakePtyPort({ startedAtOnce: false })
    const owner = fakePage(pageId())
    try {
      attachTerminal(
        platform,
        { id: sid('start-test'), attachId: checkedAttachId('abc'), cwd: '' },
        { cols: 80, rows: 24 },
        owner,
        ptys.port,
        log,
        scopes.scopeOf
      )
      const closed = closeTerminal(sid('start-test')).catch(() => {})
      await vi.advanceTimersByTimeAsync(10_000)
      expect(ptys.last().kills).toEqual(['hangup'])
      ptys.last().start()
      await vi.advanceTimersByTimeAsync(3_000)
      expect(ptys.last().kills).toEqual(['hangup', 'force'])
      ptys.last().exit()
      await closed
    } finally {
      vi.useRealTimers()
    }
  })
})

it('trennt das Terminal, sobald der Bereich seines Fensters endet', () => {
  const ptys = fakePtyPort()
  const owner = fakePage(pageId())
  attachTerminal(
    platform,
    { id: sid('bereich-test'), attachId: checkedAttachId('abc'), cwd: '' },
    { cols: 80, rows: 24 },
    owner,
    ptys.port,
    log,
    scopes.scopeOf
  )
  expect(isAttached(sid('bereich-test'))).toBe(true)

  scopes.endScopeOf(owner)

  expect(isAttached(sid('bereich-test'))).toBe(false)
  expect(ptys.last().kills).toEqual(['hangup'])
})

it('startet die PTY mit der Größe, die während des Anhängens kam (T10)', async () => {
  const ptys = fakePtyPort()
  const owner = fakePage(pageId())
  const other = fakePage(pageId())
  const done = attachStarting(sid('groesse-test'), owner)
  resizeTerminal(sid('groesse-test'), { cols: 120, rows: 40 }, owner)
  // Ein anderes Fenster ändert nichts an diesem Anhängen.
  resizeTerminal(sid('groesse-test'), { cols: 10, rows: 5 }, other)
  attachTerminal(
    platform,
    { id: sid('groesse-test'), attachId: checkedAttachId('abc'), cwd: '' },
    { cols: 80, rows: 24 },
    owner,
    ptys.port,
    log,
    scopes.scopeOf
  )
  done()
  await settle()
  scopes.endScopeOf(owner)
  // Das endende `attach` muss zu Ende sein, bevor ein neues läuft (terminal/24).
  ptys.last().exit()
  // Ohne laufendes Anhängen bleibt keine Größe hängen.
  resizeTerminal(sid('groesse-test'), { cols: 99, rows: 33 }, owner)
  attachTerminal(
    platform,
    { id: sid('groesse-test'), attachId: checkedAttachId('abc'), cwd: '' },
    { cols: 80, rows: 24 },
    owner,
    ptys.port,
    log,
    scopes.scopeOf
  )
  scopes.endScopeOf(owner)
  expect(ptys.spawned.map(({ request }) => ({ cols: request.cols, rows: request.rows }))).toEqual([
    { cols: 120, rows: 40 },
    { cols: 80, rows: 24 }
  ])
})

it('meldet eine verlorene Verbindung als PtyExit', () => {
  const ptys = fakePtyPort()
  const owner = fakePage(pageId())
  attachTerminal(
    platform,
    { id: sid('verloren-test'), attachId: checkedAttachId('abc'), cwd: '' },
    { cols: 80, rows: 24 },
    owner,
    ptys.port,
    log,
    scopes.scopeOf
  )
  ptys.last().exit({ kind: 'host-lost' })
  expect(owner.send).toHaveBeenCalledWith(terminal.exit.channel, {
    sessionId: 'verloren-test',
    exit: { kind: 'host-lost' }
  })
})

it('schreibt keinen Hinweis in die Ausgabe: Das Ende trägt nur die Tatsache', () => {
  const ptys = fakePtyPort()
  const owner = fakePage(pageId())
  attachTerminal(
    platform,
    { id: sid('hinweis-test'), attachId: checkedAttachId('abc'), cwd: '' },
    { cols: 80, rows: 24 },
    owner,
    ptys.port,
    log,
    scopes.scopeOf
  )
  ptys.last().output('Hallo')
  ptys.last().exit({ kind: 'host-lost' })
  expect(owner.send.mock.calls.map(([channel, value]) => [channel, value])).toEqual([
    [terminal.data.channel, { sessionId: 'hinweis-test', data: 'Hallo' }],
    [terminal.exit.channel, { sessionId: 'hinweis-test', exit: { kind: 'host-lost' } }]
  ])
})

it('verbirgt die Schreibmarke nicht für das Bild, nach dem Claude Code sie 100 ms später wieder zeigt (terminal/26)', () => {
  vi.useFakeTimers()
  try {
    const ptys = fakePtyPort()
    const owner = window()
    attachTerminal(
      platform,
      { id: sid('marke-test'), attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 },
      owner,
      ptys.port,
      log,
      scopes.scopeOf
    )
    ptys.last().output('\x1b[?25l\x1b[H> hallo\x1b[34;12H')
    vi.advanceTimersByTime(100)
    ptys.last().output('\x1b[?25h')
    vi.advanceTimersByTime(500)
    const sent = owner.send.mock.calls
      .filter(([channel]) => channel === terminal.data.channel)
      .map(([, value]) => (value as { data: string }).data)
    expect(sent).toEqual(['\x1b[H> hallo\x1b[34;12H'])
  } finally {
    vi.useRealTimers()
  }
})

function window(): FakePage {
  return fakePage(pageId())
}

describe('Wem ein Terminal gehört', () => {
  it('jede Session höchstens einmal: dasselbe Fenster bekommt true, ein anderes false, ohne zweiten Prozess', () => {
    const ptys = fakePtyPort()
    const owner = window()
    const other = window()
    const session = { id: sid('besitz-test'), attachId: checkedAttachId('abc'), cwd: '' }
    expect(attachTerminal(platform, session, { cols: 80, rows: 24 }, owner, ptys.port, log, scopes.scopeOf)).toEqual(
      attached
    )
    expect(attachTerminal(platform, session, { cols: 80, rows: 24 }, owner, ptys.port, log, scopes.scopeOf)).toEqual(
      attached
    )
    expect(attachTerminal(platform, session, { cols: 80, rows: 24 }, other, ptys.port, log, scopes.scopeOf)).toEqual(
      notAttached
    )
    expect(ptys.spawned).toHaveLength(1)
    // Das Beenden trifft nur die Nachkommen von `claude attach`, nie den Hintergrunddienst (entschieden 2026-12-10).
    expect(ptys.last().request.tree).toBe('descendants')
    expect(terminalOwner(sid('besitz-test'))).toBe(owner)
    scopes.endScopeOf(owner)
    expect(terminalOwner(sid('besitz-test'))).toBeUndefined()
  })

  it('zwei Objekte mit derselben id sind ein Besitzer (technik/74)', () => {
    const ptys = fakePtyPort()
    const owner = window()
    // Wie eine Hülle, die ein Host je Aufruf neu baut: anderes Objekt, dieselbe Seite.
    const same = { ...owner }
    const session = { id: sid('gleiche-id-test'), attachId: checkedAttachId('abc'), cwd: '' }
    expect(attachTerminal(platform, session, { cols: 80, rows: 24 }, owner, ptys.port, log, scopes.scopeOf)).toEqual(
      attached
    )
    expect(attachTerminal(platform, session, { cols: 80, rows: 24 }, same, ptys.port, log, scopes.scopeOf)).toEqual(
      attached
    )
    writeTerminal(sid('gleiche-id-test'), 'eigen', same)
    resizeTerminal(sid('gleiche-id-test'), { cols: 100, rows: 30 }, same)

    expect(ptys.spawned).toHaveLength(1)
    expect(ptys.last().written).toEqual(['eigen'])
    expect(ptys.last().resized).toEqual([[100, 30]])
    scopes.endScopeOf(owner)
    expect(terminalOwner(sid('gleiche-id-test'))).toBeUndefined()
  })

  it('Tippen und Größe aus einem fremden Fenster gehen ins Leere', () => {
    const ptys = fakePtyPort()
    const owner = window()
    const other = window()
    attachTerminal(
      platform,
      { id: sid('fremd-test'), attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 },
      owner,
      ptys.port,
      log,
      scopes.scopeOf
    )

    writeTerminal(sid('fremd-test'), 'fremd', other)
    resizeTerminal(sid('fremd-test'), { cols: 10, rows: 5 }, other)
    writeTerminal(sid('fremd-test'), 'eigen', owner)
    resizeTerminal(sid('fremd-test'), { cols: 100, rows: 30 }, owner)
    // Ohne Terminal geht es ebenso ins Leere, ohne zu werfen.
    writeTerminal(sid('gibt-es-nicht'), 'x', owner)

    expect(ptys.last().written).toEqual(['eigen'])
    expect(ptys.last().resized).toEqual([[100, 30]])
    scopes.endScopeOf(owner)
  })

  it('Ausgabe geht nur an das eigene Fenster, das Ende meldet den Exit-Code und gibt die Session frei', () => {
    const ptys = fakePtyPort()
    const owner = window()
    const changes: Array<string | undefined> = []
    const listening = onAttachmentsChanged((exitedId) => changes.push(exitedId))
    try {
      attachTerminal(
        platform,
        { id: sid('ende-test'), attachId: checkedAttachId('abc'), cwd: '' },
        { cols: 80, rows: 24 },
        owner,
        ptys.port,
        log,
        scopes.scopeOf
      )
      ptys.last().output('Hallo')
      ptys.last().exit({ code: 3 })

      expect(owner.send.mock.calls).toEqual([
        [terminal.data.channel, { sessionId: 'ende-test', data: 'Hallo' }],
        [
          terminal.exit.channel,
          { sessionId: 'ende-test', exit: { kind: 'exited', code: 3, beforeOutput: false, killed: false } }
        ]
      ])
      // Erst geöffnet, dann von selbst beendet: mit der ID.
      expect(changes).toEqual([undefined, 'ende-test'])
      expect(isAttached(sid('ende-test'))).toBe(false)
      expect(hasTerminalWork(sid('ende-test'))).toBe(false)
      // Danach darf ein anderes Fenster sie öffnen.
      const other = window()
      expect(
        attachTerminal(
          platform,
          { id: sid('ende-test'), attachId: checkedAttachId('abc'), cwd: '' },
          { cols: 80, rows: 24 },
          other,
          fakePtyPort().port,
          log,
          scopes.scopeOf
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
    attachTerminal(
      platform,
      { id: sid('getrennt-test'), attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 },
      owner,
      ptys.port,
      log,
      scopes.scopeOf
    )
    const closed = closeTerminal(sid('getrennt-test'))
    // Die App sagt dem Fenster selbst, dass das Terminal zum Beenden ging.
    expect(owner.send.mock.calls).toEqual([
      [
        terminal.exit.channel,
        {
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
    expect(hasTerminalWork(sid('getrennt-test'))).toBe(false)
  })

  it('endet der Prozess sofort auf hangup, meldet das Schließen dem Fenster trotzdem das Beenden', async () => {
    const ptys = fakePtyPort({ onKill: (pty) => pty.exit() })
    const owner = window()
    const changes: Array<string | undefined> = []
    const listening = onAttachmentsChanged((exitedId) => changes.push(exitedId))
    try {
      attachTerminal(
        platform,
        { id: sid('sofort-test'), attachId: checkedAttachId('abc'), cwd: '' },
        { cols: 80, rows: 24 },
        owner,
        ptys.port,
        log,
        scopes.scopeOf
      )
      await closeTerminal(sid('sofort-test'))

      expect(owner.send.mock.calls).toEqual([
        [
          terminal.exit.channel,
          {
            sessionId: 'sofort-test',
            exit: { kind: 'exited', code: 0, beforeOutput: false, killed: true },
            stopping: true
          }
        ]
      ])
      expect(changes).toEqual([undefined, undefined])
      expect(hasTerminalWork(sid('sofort-test'))).toBe(false)
    } finally {
      listening.dispose()
    }
  })

  it('nach dispose hört der Zuhörer nichts mehr; ein späterer bleibt vom alten Abbau unberührt (technik/148)', () => {
    const ptys = fakePtyPort()
    const owner = window()
    const before: Array<string | undefined> = []
    const after: Array<string | undefined> = []
    const old = onAttachmentsChanged((exitedId) => before.push(exitedId))
    old.dispose()
    attachTerminal(
      platform,
      { id: sid('abgebaut-test'), attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 },
      owner,
      ptys.port,
      log,
      scopes.scopeOf
    )
    ptys.last().exit({ code: 0 })
    expect(before).toEqual([])

    const listening = onAttachmentsChanged((exitedId) => after.push(exitedId))
    try {
      // Ein zweites `dispose` des alten nimmt den neuen nicht ab.
      old.dispose()
      attachTerminal(
        platform,
        { id: sid('abgebaut-test'), attachId: checkedAttachId('abc'), cwd: '' },
        { cols: 80, rows: 24 },
        owner,
        ptys.port,
        log,
        scopes.scopeOf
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

  it('gilt nach der letzten Grenze als verloren: `ending` endet auch ohne Ende-Meldung', async () => {
    vi.useFakeTimers()
    const ptys = fakePtyPort()
    const lostLog = { error: vi.fn(), info: vi.fn() }
    try {
      attachTerminal(
        platform,
        session('verloren-test'),
        { cols: 80, rows: 24 },
        owner(),
        ptys.port,
        lostLog,
        scopes.scopeOf
      )
      const first = closeTerminal(sid('verloren-test'))
      const rejected = expect(first).resolves.toMatchObject({ kind: 'busy' })
      await vi.advanceTimersByTimeAsync(4_000)
      await rejected
      expect(hasTerminalWork(sid('verloren-test'))).toBe(true)
      await vi.advanceTimersByTimeAsync(5_000)
      expect(hasTerminalWork(sid('verloren-test'))).toBe(false)
      // Im Protokoll, das das Anhängen bekam (technik/147).
      expect(lostLog.info).toHaveBeenCalledWith('Terminal verloren', { afterForceMs: expect.any(Number) })
      await expect(closeTerminal(sid('verloren-test'))).resolves.toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })

  it('ein Anhängen während des Endens wird abgelehnt, `terminalsEnded` wartet bis zum Ende', async () => {
    vi.useFakeTimers()
    const ptys = fakePtyPort()
    const window = owner()
    try {
      attachTerminal(platform, session('neben-test'), { cols: 80, rows: 24 }, window, ptys.port, log, scopes.scopeOf)
      void closeTerminal(sid('neben-test')).catch(() => {})
      expect(
        attachTerminal(platform, session('neben-test'), { cols: 80, rows: 24 }, window, ptys.port, log, scopes.scopeOf)
      ).toEqual(busy)
      expect(ptys.spawned).toHaveLength(1)
      let ended = false
      void terminalsEnded(sid('neben-test')).then(() => (ended = true))
      await vi.advanceTimersByTimeAsync(1_000)
      expect(ended).toBe(false)
      ptys.last().exit()
      await vi.advanceTimersByTimeAsync(0)
      expect(ended).toBe(true)
      expect(
        attachTerminal(platform, session('neben-test'), { cols: 80, rows: 24 }, window, ptys.port, log, scopes.scopeOf)
      ).toEqual(attached)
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
      attachTerminal(platform, session('clear-alt'), { cols: 80, rows: 24 }, window, ptys.port, log, scopes.scopeOf)
      detachTerminal(sid('clear-alt'), owner(), sid('clear-neu'))
      expect(ptys.last().kills).toEqual([])
      detachTerminal(sid('clear-alt'), window, sid('clear-neu'))
      expect(ptys.last().kills).toEqual(['hangup'])
      expect(isAttached(sid('clear-alt'))).toBe(false)
      expect(hasTerminalWork(sid('clear-neu'))).toBe(true)
      expect(
        attachTerminal(platform, session('clear-neu'), { cols: 80, rows: 24 }, window, ptys.port, log, scopes.scopeOf)
      ).toEqual(busy)
      ptys.last().exit()
      await terminalsEnded(sid('clear-neu'))
      expect(
        attachTerminal(platform, session('clear-neu'), { cols: 80, rows: 24 }, window, ptys.port, log, scopes.scopeOf)
      ).toEqual(attached)
      expect(ptys.spawned).toHaveLength(2)
      expect(hasTerminalWork(sid('clear-alt'))).toBe(false)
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
      attachTerminal(holding, session('zeitgeber-test'), { cols: 80, rows: 24 }, page, ptys.port, log, scopes.scopeOf)
      ptys.last().output('Startdateien der Shell')
      void closeTerminal(sid('zeitgeber-test')).catch(() => {})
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
  const withWorktrees = createTerminals({
    attachSession: (id) => platform.claudeTerminal(['attach', id]),
    pty: fakePtyPort().port,
    log,
    scopeOf: scopes.scopeOf,
    worktreeRootsOf: (environment) => (environment === '/repo' ? ['/repo.worktrees/x'] : [])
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
    const starter = { id: pageId(), isDestroyed: () => false } as unknown as Page
    const done = withWorktrees.beginStart(starter, '/repo.worktrees/x', 'posix')
    const looked = attachFrom('/repo', { id: pageId(), isDestroyed: () => false } as unknown as Page)
    await settle()
    expect(looked.up).toBe(false)
    done()
    await settle()
    expect(looked.up).toBe(true)
  })

  it('und umgekehrt: ein Start im Hauptordner hält das Anhängen im Worktree auf', async () => {
    const starter = { id: pageId(), isDestroyed: () => false } as unknown as Page
    const done = withWorktrees.beginStart(starter, '/repo', 'posix')
    const looked = attachFrom('/repo.worktrees/x', { id: pageId(), isDestroyed: () => false } as unknown as Page)
    await settle()
    expect(looked.up).toBe(false)
    done()
    await settle()
    expect(looked.up).toBe(true)
  })

  it('ein Start in einer fremden Umgebung hält nicht auf', async () => {
    const starter = { id: pageId(), isDestroyed: () => false } as unknown as Page
    const done = withWorktrees.beginStart(starter, '/anderswo', 'posix')
    const looked = attachFrom('/repo', { id: pageId(), isDestroyed: () => false } as unknown as Page)
    await settle()
    expect(looked.up).toBe(true)
    done()
  })
})

describe('Ein Start in einem neuen Worktree hält das Anhängen an dessen Ort auf (worktree-management/04)', () => {
  const plain = createTerminals({
    attachSession: (id) => platform.claudeTerminal(['attach', id]),
    pty: fakePtyPort().port,
    log,
    scopeOf: scopes.scopeOf
  })

  it('nennt offene Starts je Ordner: der vorhandene Worktree ja, der Ort eines neuen nur für sich (worktree-management/11)', () => {
    const starter = { id: pageId(), isDestroyed: () => false } as unknown as Page
    const existing = plain.beginStart(starter, '/repo', 'posix', ['/repo.worktrees/a'])
    const fresh = plain.beginStart(starter, '/repo', 'posix', ['/repo.worktrees'])
    expect(plain.isStartingIn('/repo.worktrees/a')).toBe(true)
    expect(plain.isStartingIn('/repo.worktrees/b')).toBe(false)
    expect(plain.isStartingIn('/repo')).toBe(false)
    existing()
    expect(plain.isStartingIn('/repo.worktrees/a')).toBe(false)
    expect(plain.isStartingIn('/repo.worktrees')).toBe(true)
    fresh()
    expect(plain.isStartingIn('/repo.worktrees')).toBe(false)
  })

  it('hold: der Ordner des neuen Worktrees zählt, sobald Git ihn nennt, bis der Start endet (worktree-management/18)', () => {
    const starter = { id: pageId(), isDestroyed: () => false } as unknown as Page
    const done = plain.beginStart(starter, '/repo', 'posix', ['/ssd/worktrees'])
    expect(plain.isStartingIn('/repo.worktrees/neu')).toBe(false)
    done.hold('/repo.worktrees/neu')
    expect(plain.isStartingIn('/repo.worktrees/neu')).toBe(true)
    done()
    expect(plain.isStartingIn('/repo.worktrees/neu')).toBe(false)
    done.hold('/repo.worktrees/neu')
    expect(plain.isStartingIn('/repo.worktrees/neu')).toBe(false)
  })

  it('der Ort des neuen Worktrees zählt mit, bevor Git ihn nennt', async () => {
    const starter = { id: pageId(), isDestroyed: () => false } as unknown as Page
    const done = plain.beginStart(starter, '/anderswo', 'posix', ['/repo.worktrees'])
    const looked = { up: false }
    void plain.attachSession(
      sid('s'),
      { cols: 80, rows: 24 },
      { id: pageId(), isDestroyed: () => false } as unknown as Page,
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

describe('Shell: ein Terminal ohne Claude im Fenster (terminal/42)', () => {
  const command = { file: '/bin/zsh', args: ['-l'], env: { TERM: 'xterm-256color', LANG: undefined }, name: 'zsh' }
  const size = { cols: 80, rows: 24 }

  /** Öffnet die Shell mit dem Port des Falls. */
  function openShell(owner: Page, shellId: string, port: PtyPort): void {
    current = { platform, port, log }
    terminals.openShell(owner, shellId, size, { command, cwd: '/projekt' })
  }

  function page(): Page & { send: ReturnType<typeof vi.fn> } {
    return { id: pageId(), isDestroyed: () => false, send: vi.fn() } as unknown as Page & {
      send: ReturnType<typeof vi.fn>
    }
  }

  it('startet den Befehl der Plattform im Ordner, ohne Filter, und meldet keine Session', () => {
    const ptys = fakePtyPort()
    const owner = page()
    const changed = vi.fn()
    const listening = onAttachmentsChanged(changed)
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
      expect(owner.send).toHaveBeenCalledWith('shell.data', { shellId: 'a', data: 'Last login\r\n% ' })
      ptys.last().exit({ code: 2 })
      expect(owner.send).toHaveBeenCalledWith('shell.exit', {
        shellId: 'a',
        exit: { kind: 'exited', code: 2, beforeOutput: false, killed: false }
      })
      expect(changed).not.toHaveBeenCalled()
    } finally {
      listening.dispose()
    }
  })

  it('nennt die Startordner der Shells, die noch nicht beendet sind, aus allen Fenstern (worktree-management/22)', () => {
    const ptys = fakePtyPort()
    current = { platform, port: ptys.port, log }
    terminals.openShell(page(), 'wt', size, { command, cwd: '/repo.worktrees/wt' })
    expect(terminals.shellFolders()).toContain('/repo.worktrees/wt')
    ptys.last().exit({ code: 2 })
    expect(terminals.shellFolders()).not.toContain('/repo.worktrees/wt')
  })

  it('Tippen und Größe erreichen die PTY auch nach anderen Ereignissen, nur aus dem eigenen Fenster', () => {
    const ptys = fakePtyPort()
    const owner = page()
    openShell(owner, 'b', ptys.port)
    const shell = ptys.last()
    // Ein fremdes Ereignis des Lebenszyklus: Die PTY der Shell bleibt bekannt.
    detachTerminal(sid('keine-session'), owner)
    terminals.writeShell(owner, 'b', 'ls\r')
    terminals.writeShell(page(), 'b', 'fremd')
    terminals.resizeShell(owner, 'b', { cols: 100, rows: 30 })
    terminals.resizeShell(page(), 'b', { cols: 10, rows: 3 })
    expect(shell.written).toEqual(['ls\r'])
    expect(shell.resized).toEqual([[100, 30]])
    expect(isAttached(sid('b'))).toBe(false)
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
    terminals.ackShell(page(), 'f', 120_000)
    expect(shell.paused).toBe(true)
    terminals.ackShell(owner, 'f', 100_000)
    expect(shell.paused).toBe(true)
    terminals.ackShell(owner, 'f', 16_000)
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
    expect(owner.send).not.toHaveBeenCalledWith('shell.data', expect.anything())
    shell.exit({ killed: true })
    await expect(pending.at(-1)).resolves.toBeUndefined()
    expect(owner.send).not.toHaveBeenCalledWith('shell.exit', expect.anything())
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
    terminals.closeShell(page(), 'k')
    expect(shell.kills).toEqual([])
    terminals.closeShell(owner, 'k')
    // Den ganzen Prozessbaum beendet der Adapter ab diesem ersten Kill (ADR 0018, terminal/25).
    expect(shell.kills).toEqual(['hangup'])
    const pending = terminals.pendingTerminalExits()
    expect(pending).toHaveLength(before + 1)
    terminals.writeShell(owner, 'k', 'ls\r')
    expect(shell.written).toEqual([])
    shell.exit({ killed: true })
    await expect(pending.at(-1)).resolves.toBeUndefined()
    expect(owner.send).not.toHaveBeenCalledWith('shell.exit', expect.anything())
    expect(terminals.shellsOf(owner)).toEqual([])
  })

  it('Schließen einer beendeten Shell vergisst sie, ohne Kill; dieselbe Nummer startet danach neu (terminal/43)', () => {
    const ptys = fakePtyPort()
    const owner = page()
    openShell(owner, 'l', ptys.port)
    const shell = ptys.last()
    shell.exit({ code: 1 })
    expect(terminals.shellsOf(owner)).toEqual([{ shellId: 'l', shell: 'zsh', folder: '/projekt', ended: true }])
    terminals.closeShell(owner, 'l')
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
    expect(owner.send.mock.calls.filter(([channel]) => channel === 'shell.data')).toEqual([
      ['shell.data', { shellId: 'e', data: 'fake$ ' }]
    ])
    old.exit({ killed: true })
    expect(owner.send).not.toHaveBeenCalledWith('shell.exit', expect.anything())
    terminals.writeShell(owner, 'e', 'pwd\r')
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
    busy.below = [{ command: 'npm run dev' }]
    unknown.below = undefined
    foreign.below = [{ command: 'sleep 600' }]
    expect(busy.processQueries).toBe(0)

    const programs = await terminals.shellPrograms({ owner })
    expect(programs.map(({ shellId, program, owner: of }) => ({ shellId, program, same: of === owner }))).toEqual([
      { shellId: 'p1', program: { running: true, command: 'npm run dev' }, same: true },
      { shellId: 'p2', program: { running: false }, same: true },
      // Nicht feststellbar: lieber einmal zu viel fragen.
      { shellId: 'p3', program: { running: true }, same: true }
    ])
    expect(idle.processQueries).toBe(1)
    expect(foreign.processQueries).toBe(0)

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
      slow.processes = () => new Promise(() => {})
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
    ptys.last().below = [{ command: 'vim' }]
    ptys.last().exit({ code: 1 })
    openShell(owner, 'q2', ptys.port)
    const ending = ptys.last()
    ending.below = [{ command: 'vim' }]
    scopes.endScopeOf(owner)
    expect(await terminals.shellPrograms({ owner })).toEqual([])
    expect(ending.processQueries).toBe(0)
    ending.exit({ killed: true })
  })

  describe('übersteht das Neuladen des Fensters (terminal/48)', () => {
    const data = (owner: { send: ReturnType<typeof vi.fn> }): unknown[] =>
      owner.send.mock.calls.filter(([channel]) => channel === 'shell.data').map(([, value]) => value)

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
      terminals.writeShell(owner, 'r1', 'verloren')
      expect(data(owner)).toEqual([{ shellId: 'r1', data: '% npm run dev\r\n' }])

      current = { platform, port: ptys.port, log }
      terminals.openShell(owner, 'r1', { cols: 120, rows: 40 }, { command, cwd: '/anderswo' })
      expect(ptys.spawned).toHaveLength(1)
      expect(shell.resized).toEqual([[120, 40]])
      expect(data(owner).at(-1)).toEqual({ shellId: 'r1', data: '% npm run dev\r\nbereit auf :5173\r\n' })
      terminals.writeShell(owner, 'r1', 'q')
      expect(shell.written).toEqual(['q'])
      shell.output('neu')
      expect(data(owner).at(-1)).toEqual({ shellId: 'r1', data: 'neu' })
      expect(terminals.shellsOf(owner)).toEqual([{ shellId: 'r1', shell: 'zsh', folder: '/projekt', ended: false }])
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
      expect(owner.send).not.toHaveBeenCalledWith('shell.exit', expect.anything())
      expect(terminals.shellsOf(owner)).toEqual([{ shellId: 'r5', shell: 'zsh', folder: '/projekt', ended: true }])

      openShell(owner, 'r5', ptys.port)
      expect(ptys.spawned).toHaveLength(1)
      const told = owner.send.mock.calls.map(([channel]) => channel)
      expect(told.slice(-2)).toEqual(['shell.data', 'shell.exit'])
      expect(data(owner).at(-1)).toEqual({ shellId: 'r5', data: 'Fehler\r\n' })

      terminals.forgetShell(owner, 'r5')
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
        { shellId: 'n1', shell: 'zsh', folder: '/projekt', ended: false, number: 3, title: 'vim', name: 'Build' }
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
