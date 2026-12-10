import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import type { PtyExit } from '@src/main/ports/pty'
import { unixPty, type NodePtySpawn } from '@src/main/adapters/node-pty/unix'
import type { ProcessRow, SessionProcesses } from '@src/main/adapters/node-pty/session'

/** Die PID des Terminals im Fake; node-pty startet es mit `setsid`, seine Gruppe und Sitzung tragen sie. */
const LEADER = 4242

/** Die Prozessliste je Aufruf von `list` (`listNow` liefert `now`) und was an Signalen an Gruppen und Prozesse ging. */
function fakeSession(lists: ProcessRow[][] = [], now: ProcessRow[] = []) {
  const signals: Array<[number, string]> = []
  let calls = 0
  const processes: SessionProcesses = {
    list: () => Promise.resolve(lists[calls++] ?? []),
    listNow: () => now,
    signal: (pid, signal) => void signals.push([pid, signal])
  }
  return { session: { processes, wait: () => Promise.resolve() }, signals, lists: () => calls }
}

/** Bis alles erledigt ist, was schon ansteht (Liste, Wartezeit, Signale). */
const flush = (): Promise<void> => new Promise((done) => setTimeout(done))

/** node-pty, wie der Adapter es sieht: was ankam, und Ereignisse auf Zuruf. */
function fakeNodePty(options: { resizeThrows?: boolean; killThrows?: boolean } = {}) {
  const events = new EventEmitter()
  const calls: { spawn: unknown[]; kill: Array<string | undefined>; write: string[]; resize: Array<[number, number]> } =
    { spawn: [], kill: [], write: [], resize: [] }
  const spawn: NodePtySpawn = (...args) => {
    calls.spawn.push(args)
    return {
      pid: LEADER,
      write: (data: string | Buffer) => void calls.write.push(String(data)),
      resize(cols: number, rows: number) {
        if (options.resizeThrows) throw new Error('kaputt')
        calls.resize.push([cols, rows])
      },
      kill(signal?: string) {
        if (options.killThrows) throw new Error('ESRCH')
        calls.kill.push(signal)
      },
      onData: (listener: (data: string) => void) => {
        events.on('data', listener)
        return { dispose: () => void events.off('data', listener) }
      },
      onExit: (listener: (exit: { exitCode: number; signal?: number }) => void) => {
        events.on('exit', listener)
        return { dispose: () => void events.off('exit', listener) }
      }
    }
  }
  return { spawn, calls, emit: (name: 'data' | 'exit', value: unknown) => events.emit(name, value) }
}

const request = {
  file: '/bin/claude',
  args: ['attach', 'abc'],
  cwd: '/projekt',
  env: { LANG: 'de_DE.UTF-8' },
  cols: 80,
  rows: 24
}

function setup(options?: Parameters<typeof fakeNodePty>[0], lists?: ProcessRow[][]) {
  const node = fakeNodePty(options)
  const log = { error: vi.fn(), info: vi.fn() }
  const fake = fakeSession(lists)
  const port = unixPty(log, node.spawn, fake.session)
  const pty = port.spawn(request)
  const exits: PtyExit[] = []
  pty.onExit((exit) => exits.push(exit))
  return { node, log, port, pty, exits, fake }
}

describe('PTY unter Unix (node-pty)', () => {
  it('startet node-pty mit Befehl, Ordner, Umgebung und Größe; started ist sofort true', async () => {
    const { node, pty, port } = setup()
    expect(node.calls.spawn).toEqual([
      [
        '/bin/claude',
        ['attach', 'abc'],
        { name: 'xterm-256color', cols: 80, rows: 24, cwd: '/projekt', env: { LANG: 'de_DE.UTF-8' } }
      ]
    ])
    await expect(pty.started).resolves.toBe(true)
    expect(port.waitsForExitsOnQuit).toBe(true)
  })

  it('hangup und terminate gehen als SIGHUP und SIGTERM an den Prozess, force als SIGKILL', async () => {
    const { node, pty } = setup()
    pty.kill('hangup')
    pty.kill('terminate')
    pty.kill('force')
    await flush()
    expect(node.calls.kill).toEqual(['SIGHUP', 'SIGTERM', 'SIGKILL'])
  })

  it('der erste Aufruf je Art gilt, jeder weitere ist ohne Wirkung', async () => {
    const { node, pty } = setup()
    pty.kill('hangup')
    pty.kill('hangup')
    pty.kill('force')
    pty.kill('force')
    pty.kill('hangup')
    await flush()
    expect(node.calls.kill).toEqual(['SIGHUP', 'SIGKILL'])
  })

  it('nach dem Ende: kein Signal, kein Schreiben, keine Größe, und kein Fehler', async () => {
    const { node, pty, log, fake } = setup()
    node.emit('exit', { exitCode: 0 })
    pty.kill('hangup')
    pty.kill('force')
    pty.write('x')
    pty.resize(100, 30)
    await flush()
    expect(node.calls).toMatchObject({ kill: [], write: [], resize: [] })
    expect(fake.signals).toEqual([])
    expect(log.error).not.toHaveBeenCalled()
  })

  it('resize und kill werfen nie: der Fehler steht im Protokoll', () => {
    const { pty, log } = setup({ resizeThrows: true, killThrows: true })
    expect(() => pty.resize(100, 30)).not.toThrow()
    expect(() => pty.kill('terminate')).not.toThrow()
    expect(log.error).toHaveBeenCalledTimes(2)
  })

  it('reicht Ausgabe durch und meldet das Ende genau einmal, mit den Fakten', () => {
    const { node, pty, exits } = setup()
    const data: string[] = []
    pty.onData((text) => data.push(text))
    node.emit('data', 'Hallo ✓')
    pty.kill('terminate')
    node.emit('exit', { exitCode: 0, signal: 15 })
    node.emit('exit', { exitCode: 0, signal: 15 })
    node.emit('data', 'spät')
    expect(data).toEqual(['Hallo ✓'])
    expect(exits).toEqual([{ kind: 'exited', code: 0, signal: 15, beforeOutput: false, killed: true }])
  })

  it('bündelt die Ausgabe wie unter Windows: erstes Stück sofort, dann alle 5 ms, der Rest vor dem Ende', () => {
    vi.useFakeTimers()
    try {
      const { node, pty, exits } = setup()
      const data: string[] = []
      pty.onData((text) => data.push(text))
      node.emit('data', 'a')
      node.emit('data', 'b')
      node.emit('data', 'c')
      expect(data).toEqual(['a'])
      vi.advanceTimersByTime(5)
      expect(data).toEqual(['a', 'bc'])
      node.emit('data', 'd')
      node.emit('exit', { exitCode: 0 })
      expect(data).toEqual(['a', 'bc', 'd'])
      expect(exits).toEqual([{ kind: 'exited', code: 0, beforeOutput: false, killed: false }])
    } finally {
      vi.useRealTimers()
    }
  })

  it('ohne Ausgabe und ohne kill: beforeOutput true, killed false, kein Signal', () => {
    const { node, exits } = setup()
    node.emit('exit', { exitCode: 2, signal: 0 })
    expect(exits).toEqual([{ kind: 'exited', code: 2, beforeOutput: true, killed: false }])
  })

  it('ein abgemeldeter Zuhörer hört nichts mehr', () => {
    const { node, pty } = setup()
    const data: string[] = []
    const subscription = pty.onData((text) => data.push(text))
    subscription.dispose()
    node.emit('data', 'x')
    expect(data).toEqual([])
  })

  it('Ein Zuhörer, der wirft, hält die anderen nicht auf (Zusage am Port)', () => {
    const { node, pty, log, exits } = setup()
    const data: string[] = []
    pty.onData(() => {
      throw new Error('Zuhörer kaputt')
    })
    pty.onData((text) => data.push(text))
    pty.onExit(() => {
      throw new Error('Zuhörer kaputt')
    })
    const later: PtyExit[] = []
    pty.onExit((exit) => later.push(exit))
    node.emit('data', 'x')
    node.emit('exit', { exitCode: 0 })
    expect(data).toEqual(['x'])
    expect(exits).toHaveLength(1)
    expect(later).toHaveLength(1)
    expect(log.error).toHaveBeenCalledTimes(2)
  })
})

describe('force beendet die ganze Sitzung (terminal/54)', () => {
  /** Das Terminal, ein Kind in seiner Gruppe und ein Hintergrund-Job in eigener Gruppe, beide in seiner Sitzung. */
  const session: ProcessRow[] = [
    { pid: 1, parent: 0, group: 1, session: 1 },
    { pid: LEADER, parent: process.pid, group: LEADER, session: LEADER },
    { pid: 5000, parent: LEADER, group: LEADER, session: LEADER },
    { pid: 5001, parent: LEADER, group: 5001, session: LEADER }
  ]
  /** Nach dem Ende des Terminals: Das Kind hängt an PID 1, der Job hat ein Kind bekommen. */
  const after: ProcessRow[] = [
    { pid: 1, parent: 0, group: 1, session: 1 },
    { pid: 5000, parent: 1, group: LEADER, session: LEADER },
    { pid: 5001, parent: 1, group: 5001, session: LEADER },
    { pid: 5002, parent: 5001, group: 5001, session: LEADER },
    { pid: 6000, parent: 1, group: 6000, session: 6000 }
  ]

  it('liest erst die Liste, dann SIGKILL an den Prozess und SIGHUP an die Gruppen, nach der Wartezeit SIGKILL an den Rest', async () => {
    const { node, pty, fake } = setup({}, [session, after])
    pty.kill('force')
    await flush()
    expect(fake.lists()).toBe(2)
    expect(node.calls.kill).toEqual(['SIGKILL'])
    expect(fake.signals).toEqual([
      [-LEADER, 'SIGHUP'],
      [-5001, 'SIGHUP'],
      [5000, 'SIGKILL'],
      [5001, 'SIGKILL'],
      [5002, 'SIGKILL']
    ])
  })

  it('SIGKILL an die Sitzung kommt erst nach der Wartezeit, auch wenn das Terminal vorher endet', async () => {
    const node = fakeNodePty()
    const fake = fakeSession([session, after])
    let waited: (() => void) | undefined
    const wait = vi.fn(() => new Promise<void>((done) => (waited = done)))
    const port = unixPty({ error: vi.fn(), info: vi.fn() }, node.spawn, { processes: fake.session.processes, wait })
    const pty = port.spawn(request)
    pty.kill('force')
    await flush()
    expect(wait).toHaveBeenCalledWith(1_000)
    node.emit('exit', { exitCode: 0, signal: 9 })
    expect(fake.signals.filter(([, signal]) => signal === 'SIGKILL')).toEqual([])
    waited?.()
    await flush()
    expect(fake.signals.filter(([, signal]) => signal === 'SIGKILL').map(([pid]) => pid)).toEqual([5000, 5001, 5002])
  })

  it('ohne lesbare Prozessliste trifft force den Prozess und seine Gruppe', async () => {
    const { node, pty, fake } = setup()
    pty.kill('force')
    await flush()
    expect(node.calls.kill).toEqual(['SIGKILL'])
    expect(fake.signals).toEqual([[-LEADER, 'SIGHUP']])
  })

  it('wirft das Beenden des Prozesses, gehen die Signale an die Sitzung trotzdem; der Fehler steht im Protokoll', async () => {
    const { pty, fake, log } = setup({ killThrows: true }, [session, after])
    pty.kill('force')
    await flush()
    expect(log.error).toHaveBeenCalledWith('Terminal beenden', expect.any(Error))
    expect(fake.signals).toContainEqual([5002, 'SIGKILL'])
  })

  it('scheitert das Beenden der Sitzung, steht es im Protokoll', async () => {
    const node = fakeNodePty()
    const log = { error: vi.fn(), info: vi.fn() }
    const processes: SessionProcesses = {
      list: () => Promise.reject(new Error('kaputt')),
      listNow: () => [],
      signal: vi.fn()
    }
    const pty = unixPty(log, node.spawn, { processes, wait: () => Promise.resolve() }).spawn(request)
    pty.kill('force')
    await flush()
    expect(log.error).toHaveBeenCalledWith('Sitzung des Terminals beenden', expect.any(Error))
  })
})

describe('Zusagen des PTY-Ports unter Unix', () => {
  it('spawn wirft nie: scheitert node-pty, ist started false und das Ende open-failed', async () => {
    const log = { error: vi.fn(), info: vi.fn() }
    const port = unixPty(log, () => {
      throw new Error('EACCES')
    })
    let pty: ReturnType<typeof port.spawn> | undefined
    expect(() => (pty = port.spawn(request))).not.toThrow()
    const exits: PtyExit[] = []
    pty!.onExit((exit) => exits.push(exit))
    await expect(pty!.started).resolves.toBe(false)
    expect(exits).toEqual([{ kind: 'open-failed', error: 'Error: EACCES' }])
    expect(log.error).toHaveBeenCalledWith('Terminal öffnen', expect.any(Error))
    // force wartet auf started und schickt dann nichts; nichts wirft.
    pty!.kill('force')
    pty!.write('x')
    pty!.resize(1, 1)
  })

  it('wer sich nach dem Ende anmeldet, bekommt es nachgeliefert, genau einmal und nicht während des Aufrufs', async () => {
    const { node, pty } = setup()
    node.emit('exit', { exitCode: 4 })
    const late: PtyExit[] = []
    pty.onExit((exit) => late.push(exit))
    expect(late).toEqual([])
    await Promise.resolve()
    expect(late).toEqual([{ kind: 'exited', code: 4, beforeOutput: true, killed: false }])
    node.emit('exit', { exitCode: 5 })
    await Promise.resolve()
    expect(late).toHaveLength(1)
  })

  it('ein nach dem Ende angemeldeter Zuhörer, der sich gleich wieder abmeldet, hört nichts', async () => {
    const { node, pty } = setup()
    node.emit('exit', { exitCode: 0 })
    const late: PtyExit[] = []
    pty.onExit((exit) => late.push(exit)).dispose()
    await Promise.resolve()
    expect(late).toEqual([])
  })

  it('shutdown: jedes lebende Terminal endet genau einmal mit host-lost, SIGKILL geht an den Prozess', () => {
    const nodes: ReturnType<typeof fakeNodePty>[] = []
    const log = { error: vi.fn(), info: vi.fn() }
    const fake = fakeSession()
    const port = unixPty(
      log,
      (...args) => {
        const node = fakeNodePty()
        nodes.push(node)
        return node.spawn(...args)
      },
      fake.session
    )
    const ended = port.spawn(request)
    const living = port.spawn(request)
    const endedExits: PtyExit[] = []
    const livingExits: PtyExit[] = []
    ended.onExit((exit) => endedExits.push(exit))
    living.onExit((exit) => livingExits.push(exit))
    nodes[0]!.emit('exit', { exitCode: 0 })

    port.shutdown()
    expect(endedExits).toEqual([{ kind: 'exited', code: 0, beforeOutput: true, killed: false }])
    expect(livingExits).toEqual([{ kind: 'host-lost' }])
    expect(nodes.map((node) => node.calls.kill)).toEqual([[], ['SIGKILL']])

    // Das späte Ende des Prozesses und ein zweites shutdown ändern nichts.
    nodes[1]!.emit('exit', { exitCode: 0, signal: 1 })
    port.shutdown()
    expect(livingExits).toHaveLength(1)
  })
})

describe('shutdown beendet die Sitzungen hart (terminal/54, Beenden der App)', () => {
  const living: ProcessRow[] = [
    { pid: 1, parent: 0, group: 1, session: 1 },
    { pid: LEADER, parent: process.pid, group: LEADER, session: LEADER },
    { pid: 5000, parent: LEADER, group: LEADER, session: LEADER },
    { pid: 5001, parent: LEADER, group: 5001, session: LEADER },
    { pid: 6000, parent: 1, group: 6000, session: 6000 }
  ]

  it('lebt das Terminal: sofort SIGKILL an seine Sitzung und den Prozess, kein SIGHUP, alles noch im Aufruf', () => {
    const node = fakeNodePty()
    const fake = fakeSession([], living)
    const port = unixPty({ error: vi.fn(), info: vi.fn() }, node.spawn, fake.session)
    const exits: PtyExit[] = []
    port.spawn(request).onExit((exit) => exits.push(exit))
    port.shutdown()
    expect(fake.signals).toEqual([
      [-LEADER, 'SIGKILL'],
      [-5001, 'SIGKILL'],
      [LEADER, 'SIGKILL'],
      [5000, 'SIGKILL'],
      [5001, 'SIGKILL']
    ])
    expect(node.calls.kill).toEqual(['SIGKILL'])
    expect(exits).toEqual([{ kind: 'host-lost' }])
  })

  it('läuft force noch (Terminal schon beendet, Wartezeit offen): shutdown holt das SIGKILL sofort nach', async () => {
    const node = fakeNodePty()
    const after: ProcessRow[] = [
      { pid: 1, parent: 0, group: 1, session: 1 },
      { pid: 5000, parent: 1, group: LEADER, session: LEADER },
      { pid: 5001, parent: 1, group: 5001, session: LEADER },
      { pid: 6000, parent: 1, group: 6000, session: 6000 }
    ]
    const fake = fakeSession([living], after)
    const wait = vi.fn(() => new Promise<void>(() => {}))
    const port = unixPty({ error: vi.fn(), info: vi.fn() }, node.spawn, { processes: fake.session.processes, wait })
    port.spawn(request).kill('force')
    await flush()
    node.emit('exit', { exitCode: 0, signal: 9 })
    fake.signals.length = 0
    port.shutdown()
    expect(fake.signals).toEqual([
      [-LEADER, 'SIGKILL'],
      [-5001, 'SIGKILL'],
      [5000, 'SIGKILL'],
      [5001, 'SIGKILL']
    ])
  })

  it('nach beginQuit: endet das Terminal auf hangup, bekommt seine Sitzung bei shutdown trotzdem SIGKILL', () => {
    // macOS: keine Sitzung in der Liste; das Kind fände sich nach dem Ende nur über beginQuit.
    const mac = living.map(({ session: _session, ...row }) => row)
    const after: ProcessRow[] = [
      { pid: 5001, parent: 1, group: 5001 },
      { pid: 6000, parent: 1, group: 6000 }
    ]
    const node = fakeNodePty()
    let now = mac
    const fake = fakeSession()
    const processes = { ...fake.session.processes, listNow: () => now }
    const port = unixPty({ error: vi.fn(), info: vi.fn() }, node.spawn, { processes, wait: fake.session.wait })
    port.spawn(request).kill('hangup')
    port.beginQuit()
    node.emit('exit', { exitCode: 0, signal: 1 })
    now = after
    port.shutdown()
    expect(fake.signals).toEqual([
      [-5001, 'SIGKILL'],
      [5001, 'SIGKILL']
    ])
  })

  it('ein Terminal, das vor beginQuit ohne force endete, berührt shutdown nicht', () => {
    const { node, port, fake } = setup({}, [])
    node.emit('exit', { exitCode: 0 })
    port.beginQuit()
    port.shutdown()
    expect(fake.signals).toEqual([])
  })

  it('ein abgeschlossenes force berührt shutdown nicht', async () => {
    const { node, port, pty, fake } = setup({}, [living, []])
    pty.kill('force')
    await flush()
    node.emit('exit', { exitCode: 0, signal: 9 })
    fake.signals.length = 0
    port.shutdown()
    expect(fake.signals).toEqual([])
  })
})
