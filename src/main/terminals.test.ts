import type { WebContents } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { checkedAttachId } from './adapters/claude-cli'
import { endScopeOf } from './ipc/window-scope'
import { collectTimings, type TimedOperation } from '../shared/timing'
import { terminal, terminalData } from '../shared/contract/terminal'
import {
  attachStarting, attachTerminal, closeTerminal, hasTerminalWork, isAttached, onAttachmentsChanged, resizeTerminal,
  terminalOwner, writeTerminal, type TerminalSpawner
} from './terminals'

it('lässt eine Trennung erst nach dem tatsächlichen Terminalende als abgeschlossen gelten', async () => {
  vi.useFakeTimers()
  const sessionId = 'trennung-test'
  const exits: Array<(event: { exitCode: number }) => void> = []
  const spawnPty: TerminalSpawner = () => ({
    write() {},
    kill() {},
    resize() {},
    onData: () => ({ dispose() {} }),
    onExit: (listener) => {
      exits.push(listener)
      return { dispose() {} }
    }
  })
  try {
    attachTerminal({
      canSignalTerminalProcess: false,
      claudeTerminal: () => ({ file: 'claude', args: [], env: {}, outputFilter: (receive) => ({ receive, release() {} }) })
    }, { id: sessionId, attachId: checkedAttachId('abc'), cwd: '' }, { cols: 80, rows: 24 }, {
      isDestroyed: () => true
    } as WebContents, spawnPty)

    const closed = closeTerminal(sessionId)
    const timedOut = expect(closed).rejects.toMatchObject({
      failure: { kind: 'busy', message: expect.stringContaining('nicht vollständig trennen') }
    })
    await vi.advanceTimersByTimeAsync(4_000)
    await timedOut
    expect(hasTerminalWork(sessionId)).toBe(true)
    for (const exit of exits) exit({ exitCode: 0 })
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
  let data: (data: string) => void = () => {}
  let exit: (event: { exitCode: number }) => void = () => {}
  const spawnPty: TerminalSpawner = () => ({
    write() {},
    kill: () => exit({ exitCode: 0 }),
    resize() {},
    onData: (listener) => {
      data = listener
      return { dispose() {} }
    },
    onExit: (listener) => {
      const previous = exit
      exit = (event) => {
        previous(event)
        listener(event)
      }
      return { dispose() {} }
    }
  })
  const owner = { isDestroyed: () => false, send: vi.fn() } as unknown as WebContents
  try {
    attachTerminal({
      canSignalTerminalProcess: true,
      claudeTerminal: () => ({ file: 'claude', args: [], env: {}, outputFilter: (receive) => ({ receive, release() {} }) })
    }, { id: 'zeiten-test', attachId: checkedAttachId('abc'), cwd: '' }, { cols: 80, rows: 24 }, owner, spawnPty)
    data('Inhalt')
    resizeTerminal('zeiten-test', { cols: 100, rows: 30 }, owner)
    await vi.advanceTimersByTimeAsync(1_000)
    await closeTerminal('zeiten-test')

    expect(recorded.map(({ operation }) => operation).sort()).toEqual(
      ['terminal:first-output', 'terminal:kill', 'terminal:resize', 'terminal:settled']
    )
    expect(JSON.stringify(recorded)).not.toContain('Inhalt')
  } finally {
    collectTimings(undefined)
    vi.useRealTimers()
  }
})

it('schickt unter macOS nach 3 s SIGKILL hinterher', async () => {
  vi.useFakeTimers()
  const kill = vi.fn()
  const spawnPty: TerminalSpawner = () => ({
    write() {},
    kill,
    resize() {},
    onData: () => ({ dispose() {} }),
    onExit: () => ({ dispose() {} })
  })
  const owner = { isDestroyed: () => false, send: vi.fn() } as unknown as WebContents
  try {
    attachTerminal({
      canSignalTerminalProcess: true,
      claudeTerminal: () => ({ file: 'claude', args: [], env: {}, outputFilter: (receive) => ({ receive, release() {} }) })
    }, { id: 'sigkill-test', attachId: checkedAttachId('abc'), cwd: '' }, { cols: 80, rows: 24 }, owner, spawnPty)
    const closed = closeTerminal('sigkill-test').catch(() => {})
    await vi.advanceTimersByTimeAsync(4_000)
    await closed
    expect(kill.mock.calls).toEqual([[undefined], ['SIGKILL']])
  } finally {
    vi.useRealTimers()
  }
})

it('trennt das Terminal, sobald der Bereich seines Fensters endet', () => {
  const kill = vi.fn()
  const spawnPty: TerminalSpawner = () => ({
    write() {},
    kill,
    resize() {},
    onData: () => ({ dispose() {} }),
    onExit: () => ({ dispose() {} })
  })
  const owner = { isDestroyed: () => false, send: vi.fn() } as unknown as WebContents
  attachTerminal({
    canSignalTerminalProcess: false,
    claudeTerminal: () => ({ file: 'claude', args: [], env: {}, outputFilter: (receive) => ({ receive, release() {} }) })
  }, { id: 'bereich-test', attachId: checkedAttachId('abc'), cwd: '' }, { cols: 80, rows: 24 }, owner, spawnPty)
  expect(isAttached('bereich-test')).toBe(true)

  endScopeOf(owner)

  expect(isAttached('bereich-test')).toBe(false)
  expect(kill).toHaveBeenCalled()
})

it('startet die PTY mit der Größe, die während des Anhängens kam (T10)', () => {
  const sizes: unknown[] = []
  const spawnPty: TerminalSpawner = (_file, _args, options) => {
    sizes.push({ cols: options.cols, rows: options.rows })
    return { write() {}, kill() {}, resize() {}, onData: () => ({ dispose() {} }), onExit: () => ({ dispose() {} }) }
  }
  const platform = {
    canSignalTerminalProcess: false,
    claudeTerminal: () => ({ file: 'claude', args: [], env: {}, outputFilter: (receive: (data: string) => void) => ({ receive, release() {} }) })
  }
  const owner = { isDestroyed: () => false, send: vi.fn() } as unknown as WebContents
  const other = { isDestroyed: () => false, send: vi.fn() } as unknown as WebContents
  const done = attachStarting('groesse-test', owner)
  resizeTerminal('groesse-test', { cols: 120, rows: 40 }, owner)
  // Ein anderes Fenster ändert nichts an diesem Anhängen.
  resizeTerminal('groesse-test', { cols: 10, rows: 5 }, other)
  attachTerminal(platform, { id: 'groesse-test', attachId: checkedAttachId('abc'), cwd: '' },
    { cols: 80, rows: 24 }, owner, spawnPty)
  done()
  endScopeOf(owner)
  // Ohne laufendes Anhängen bleibt keine Größe hängen.
  resizeTerminal('groesse-test', { cols: 99, rows: 33 }, owner)
  attachTerminal(platform, { id: 'groesse-test', attachId: checkedAttachId('abc'), cwd: '' },
    { cols: 80, rows: 24 }, owner, spawnPty)
  endScopeOf(owner)
  expect(sizes).toEqual([{ cols: 120, rows: 40 }, { cols: 80, rows: 24 }])
})

/** Ein Terminal zum Mitschreiben: was ankam und wie es endet. */
function recordingPty() {
  const written: string[] = []
  const resized: Array<[number, number]> = []
  const data: Array<(data: string) => void> = []
  const exits: Array<(event: { exitCode: number }) => void> = []
  let spawned = 0
  const spawnPty: TerminalSpawner = () => {
    spawned++
    return {
      write: (text) => written.push(text),
      kill() {},
      resize: (cols, rows) => resized.push([cols, rows]),
      onData: (listener) => {
        data.push(listener)
        return { dispose() {} }
      },
      onExit: (listener) => {
        exits.push(listener)
        return { dispose() {} }
      }
    }
  }
  return {
    spawnPty, written, resized,
    spawned: () => spawned,
    output: (text: string) => data.forEach((listener) => listener(text)),
    exit: (exitCode: number) => exits.forEach((listener) => listener({ exitCode }))
  }
}

const platform = {
  canSignalTerminalProcess: false,
  claudeTerminal: () => ({ file: 'claude', args: [], env: {}, outputFilter: (receive: (data: string) => void) => ({ receive, release() {} }) })
}

function window(): WebContents & { send: ReturnType<typeof vi.fn> } {
  return { isDestroyed: () => false, send: vi.fn() } as unknown as WebContents & { send: ReturnType<typeof vi.fn> }
}

describe('Wem ein Terminal gehört', () => {
  it('jede Session höchstens einmal: dasselbe Fenster bekommt true, ein anderes false, ohne zweiten Prozess', () => {
    const pty = recordingPty()
    const owner = window()
    const other = window()
    const session = { id: 'besitz-test', attachId: checkedAttachId('abc'), cwd: '' }
    expect(attachTerminal(platform, session, { cols: 80, rows: 24 }, owner, pty.spawnPty)).toBe(true)
    expect(attachTerminal(platform, session, { cols: 80, rows: 24 }, owner, pty.spawnPty)).toBe(true)
    expect(attachTerminal(platform, session, { cols: 80, rows: 24 }, other, pty.spawnPty)).toBe(false)
    expect(pty.spawned()).toBe(1)
    expect(terminalOwner('besitz-test')).toBe(owner)
    endScopeOf(owner)
    expect(terminalOwner('besitz-test')).toBeUndefined()
  })

  it('Tippen und Größe aus einem fremden Fenster gehen ins Leere', () => {
    const pty = recordingPty()
    const owner = window()
    const other = window()
    attachTerminal(platform, { id: 'fremd-test', attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 }, owner, pty.spawnPty)

    writeTerminal('fremd-test', 'fremd', other)
    resizeTerminal('fremd-test', { cols: 10, rows: 5 }, other)
    writeTerminal('fremd-test', 'eigen', owner)
    resizeTerminal('fremd-test', { cols: 100, rows: 30 }, owner)
    // Ohne Terminal geht es ebenso ins Leere, ohne zu werfen.
    writeTerminal('gibt-es-nicht', 'x', owner)

    expect(pty.written).toEqual(['eigen'])
    expect(pty.resized).toEqual([[100, 30]])
    endScopeOf(owner)
  })

  it('Ausgabe geht nur an das eigene Fenster, das Ende meldet den Exit-Code und gibt die Session frei', () => {
    const pty = recordingPty()
    const owner = window()
    const changes: Array<string | undefined> = []
    onAttachmentsChanged((exitedId) => changes.push(exitedId))
    try {
      attachTerminal(platform, { id: 'ende-test', attachId: checkedAttachId('abc'), cwd: '' },
        { cols: 80, rows: 24 }, owner, pty.spawnPty)
      pty.output('Hallo')
      pty.exit(3)

      expect(owner.send.mock.calls).toEqual([
        [terminalData.channel, { sessionId: 'ende-test', data: 'Hallo' }],
        [terminal.exit.channel, { sessionId: 'ende-test', exitCode: 3 }]
      ])
      // Erst geöffnet, dann von selbst beendet: mit der ID.
      expect(changes).toEqual([undefined, 'ende-test'])
      expect(isAttached('ende-test')).toBe(false)
      expect(hasTerminalWork('ende-test')).toBe(false)
      // Danach darf ein anderes Fenster sie öffnen.
      const other = window()
      expect(attachTerminal(platform, { id: 'ende-test', attachId: checkedAttachId('abc'), cwd: '' },
        { cols: 80, rows: 24 }, other, recordingPty().spawnPty)).toBe(true)
      endScopeOf(other)
    } finally {
      onAttachmentsChanged(() => {})
    }
  })

  it('ein Prozess, den die App schon getrennt hat, meldet weder Ausgabe noch Ende', async () => {
    const pty = recordingPty()
    const owner = window()
    attachTerminal(platform, { id: 'getrennt-test', attachId: checkedAttachId('abc'), cwd: '' },
      { cols: 80, rows: 24 }, owner, pty.spawnPty)
    const closed = closeTerminal('getrennt-test')
    // Die App sagt dem Fenster selbst, dass das Terminal zum Beenden ging.
    expect(owner.send.mock.calls).toEqual([
      [terminal.exit.channel, { sessionId: 'getrennt-test', exitCode: 0, stopping: true }]
    ])
    pty.output('spät')
    pty.exit(1)
    await closed
    expect(owner.send.mock.calls).toHaveLength(1)
    expect(hasTerminalWork('getrennt-test')).toBe(false)
  })
})
