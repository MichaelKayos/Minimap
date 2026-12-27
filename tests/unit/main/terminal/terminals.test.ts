import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkedAttachId } from '@src/main/adapters/claude-cli'
import { collectTimings, type TimedOperation } from '@src/shared/util/timing'
import { terminal } from '@src/shared/contract/terminal'
import { fakePtyPort } from '../../../fakes/pty'
import { type Terminals } from '@src/main/terminal/terminals'
import { sid } from '@tests/fakes/session-id'
import { fakePage } from '@tests/fakes/connection'
import {
  type Current,
  type Scopes,
  attachVia,
  attached,
  disposeTerminals,
  log,
  pageId,
  platform,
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

it('sperrt manuelle Eingaben während einer reservierten Anweisung und gibt danach nur den Besitzer frei', async () => {
  const sessionId = sid('prompt-lock')
  const ptys = fakePtyPort({ onKill: (pty) => pty.exit() })
  const owner = fakePage(pageId())
  await attachTerminal(
    platform,
    { id: sessionId, attachId: checkedAttachId('abc'), cwd: '' },
    { cols: 80, rows: 24 },
    owner,
    ptys.port,
    log
  )
  expect(terminals.beginPrompt(sessionId)).toBe(true)
  const slot = terminals.terminalForInput(sessionId)!
  slot.write('Anweisung')
  terminals.write({ kind: 'session', sessionId: sessionId }, 'fremd', owner)
  slot.write('\r')
  terminals.endPrompt(sessionId)
  terminals.write({ kind: 'session', sessionId: sessionId }, 'falsches Fenster', fakePage(pageId()))
  terminals.write({ kind: 'session', sessionId: sessionId }, 'wieder frei', owner)
  expect(ptys.last().written).toEqual(['Anweisung', '\r', 'wieder frei'])
  scopes.endScopeOf(owner)
})
it('lässt eine Trennung erst nach dem tatsächlichen Terminalende als abgeschlossen gelten', async () => {
  vi.useFakeTimers()
  const sessionId = sid('trennung-test')
  const ptys = fakePtyPort()
  const owner = fakePage(pageId())
  try {
    await attachTerminal(
      platform,
      { id: sessionId, attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 },
      owner,
      ptys.port,
      log
    )

    const closed = terminals.closeTerminal(sessionId)
    const timedOut = expect(closed).resolves.toEqual({
      kind: 'busy',
      message: expect.stringContaining('nicht vollständig trennen')
    })
    await vi.advanceTimersByTimeAsync(4_000)
    await timedOut
    expect(terminals.hasTerminalWork(sessionId)).toBe(true)
    ptys.last().exit()
    await expect(terminals.closeTerminal(sessionId)).resolves.toBeUndefined()
    expect(terminals.hasTerminalWork(sessionId)).toBe(false)
  } finally {
    scopes.endScopeOf(owner)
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
    await attachTerminal(
      platform,
      { id: sid('zeiten-test'), attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 },
      owner,
      ptys.port,
      log
    )
    ptys.last().output('Inhalt')
    terminals.resize({ kind: 'session', sessionId: sid('zeiten-test') }, { cols: 100, rows: 30 }, owner)
    await vi.advanceTimersByTimeAsync(1_000)
    await terminals.closeTerminal(sid('zeiten-test'))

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
      await attachTerminal(
        platform,
        { id: sid('force-test'), attachId: checkedAttachId('abc'), cwd: '' },
        { cols: 80, rows: 24 },
        owner,
        ptys.port,
        log
      )
      const closed = terminals.closeTerminal(sid('force-test')).catch(() => {})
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
      await attachTerminal(
        platform,
        { id: sid('start-test'), attachId: checkedAttachId('abc'), cwd: '' },
        { cols: 80, rows: 24 },
        owner,
        ptys.port,
        log
      )
      const closed = terminals.closeTerminal(sid('start-test')).catch(() => {})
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

it('trennt das Terminal, sobald der Bereich seines Fensters endet', async () => {
  const ptys = fakePtyPort()
  const owner = fakePage(pageId())
  await attachTerminal(
    platform,
    { id: sid('bereich-test'), attachId: checkedAttachId('abc'), cwd: '' },
    { cols: 80, rows: 24 },
    owner,
    ptys.port,
    log
  )
  expect(terminals.isAttached(sid('bereich-test'))).toBe(true)

  scopes.endScopeOf(owner)

  expect(terminals.isAttached(sid('bereich-test'))).toBe(false)
  expect(ptys.last().kills).toEqual(['hangup'])
})

it('startet die PTY mit der Größe, die während des Anhängens kam (T10)', async () => {
  const ptys = fakePtyPort()
  const owner = fakePage(pageId())
  const other = fakePage(pageId())
  const target = { id: sid('groesse-test'), attachId: checkedAttachId('abc'), cwd: '' }
  current = { platform, port: ptys.port, log }
  const attaching = terminals.attachSession(target.id, { cols: 80, rows: 24 }, owner, {
    lookUp: async () => target.attachId,
    check: async () => target
  })
  terminals.resize({ kind: 'session', sessionId: target.id }, { cols: 120, rows: 40 }, owner)
  // Ein anderes Fenster ändert nichts an diesem Anhängen.
  terminals.resize({ kind: 'session', sessionId: target.id }, { cols: 10, rows: 5 }, other)
  await expect(attaching).resolves.toEqual(attached)
  scopes.endScopeOf(owner)
  // Das endende `attach` muss zu Ende sein, bevor ein neues läuft (terminal/24).
  ptys.last().exit()
  // Ohne laufendes Anhängen bleibt keine Größe hängen.
  terminals.resize({ kind: 'session', sessionId: sid('groesse-test') }, { cols: 99, rows: 33 }, owner)
  await attachTerminal(
    platform,
    { id: sid('groesse-test'), attachId: checkedAttachId('abc'), cwd: '' },
    { cols: 80, rows: 24 },
    owner,
    ptys.port,
    log
  )
  scopes.endScopeOf(owner)
  expect(ptys.spawned.map(({ request }) => ({ cols: request.cols, rows: request.rows }))).toEqual([
    { cols: 120, rows: 40 },
    { cols: 80, rows: 24 }
  ])
})

it('meldet den Verlust als PtyExit mit der Verbindung des Attach', async () => {
  const ptys = fakePtyPort()
  const owner = fakePage(pageId())
  const target = { id: sid('verloren-test'), attachId: checkedAttachId('abc'), cwd: '' }
  const connection = '8a026697-4db4-464b-a724-0ee952e9c75a'
  current = { platform, port: ptys.port, log }
  await terminals.attachSession(target.id, { cols: 80, rows: 24 }, owner, {
    connection,
    lookUp: async () => target.attachId,
    check: async () => target
  })
  ptys.last().exit({ kind: 'host-lost' })
  expect(owner.send).toHaveBeenCalledWith(terminal.exit.channel, {
    terminalId: expect.any(String),
    kind: 'attach',
    sessionId: 'verloren-test',
    connection,
    exit: { kind: 'host-lost' }
  })
})

it('schreibt keinen Hinweis in die Ausgabe: Das Ende trägt nur die Tatsache', async () => {
  const ptys = fakePtyPort()
  const owner = fakePage(pageId())
  await attachTerminal(
    platform,
    { id: sid('hinweis-test'), attachId: checkedAttachId('abc'), cwd: '' },
    { cols: 80, rows: 24 },
    owner,
    ptys.port,
    log
  )
  ptys.last().output('Hallo')
  ptys.last().exit({ kind: 'host-lost' })
  expect(owner.send.mock.calls.map(([channel, value]) => [channel, value])).toEqual([
    [terminal.data.channel, { terminalId: expect.any(String), phase: 'live', data: 'Hallo' }],
    [
      terminal.exit.channel,
      { terminalId: expect.any(String), kind: 'attach', sessionId: 'hinweis-test', exit: { kind: 'host-lost' } }
    ]
  ])
})

it('verbirgt die Schreibmarke nicht für das Bild, nach dem Claude Code sie 100 ms später wieder zeigt (terminal/26)', async () => {
  vi.useFakeTimers()
  try {
    const ptys = fakePtyPort()
    const owner = window()
    await attachTerminal(
      platform,
      { id: sid('marke-test'), attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 },
      owner,
      ptys.port,
      log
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
