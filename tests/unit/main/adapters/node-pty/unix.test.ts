import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import type { PtyExit } from '../../../../../src/main/ports/pty'
import { SESSION_KILL_AFTER_MS, unixPty, type NodePtySpawn } from '../../../../../src/main/adapters/node-pty/unix'
import type { SessionProcesses } from '../../../../../src/main/adapters/node-pty/session-groups'

/** node-pty, wie der Adapter es sieht: was ankam, und Ereignisse auf Zuruf. */
function fakeNodePty(options: { resizeThrows?: boolean; killThrows?: boolean } = {}) {
  const events = new EventEmitter()
  const calls: {
    spawn: unknown[]
    kill: Array<string | undefined>
    write: string[]
    resize: Array<[number, number]>
    flow: string[]
  } = { spawn: [], kill: [], write: [], resize: [], flow: [] }
  const spawn: NodePtySpawn = (...args) => {
    calls.spawn.push(args)
    return {
      write: (data: string | Buffer) => void calls.write.push(String(data)),
      resize(cols: number, rows: number) {
        if (options.resizeThrows) throw new Error('kaputt')
        calls.resize.push([cols, rows])
      },
      pause: () => void calls.flow.push('pause'),
      resume: () => void calls.flow.push('resume'),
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

function setup(options?: Parameters<typeof fakeNodePty>[0]) {
  const node = fakeNodePty(options)
  const log = { error: vi.fn(), info: vi.fn() }
  const port = unixPty(log, node.spawn)
  const pty = port.spawn(request)
  const exits: PtyExit[] = []
  pty.onExit((exit) => exits.push(exit))
  return { node, log, port, pty, exits }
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
    // terminal/25: Das Beenden der App wartet, bis die Terminals geendet haben.
    expect(port.waitsForExitsOnQuit).toBe(true)
  })

  it('hält node-pty an und liest weiter, je Wechsel einmal; vor dem Beenden liest es weiter (terminal/42)', () => {
    const { node, pty } = setup()
    pty.pause()
    pty.pause()
    pty.resume()
    pty.pause()
    pty.kill('hangup')
    expect(node.calls.flow).toEqual(['pause', 'resume', 'pause', 'resume'])
    expect(node.calls.kill).toEqual(['SIGHUP'])
    pty.resume()
    expect(node.calls.flow).toHaveLength(4)
  })

  it('bildet hangup, terminate und force auf SIGHUP, SIGTERM und SIGKILL ab', async () => {
    const { node, pty } = setup()
    pty.kill('hangup')
    pty.kill('terminate')
    pty.kill('force')
    await pty.started
    await Promise.resolve()
    expect(node.calls.kill).toEqual(['SIGHUP', 'SIGTERM', 'SIGKILL'])
  })

  it('der erste Aufruf je Art gilt, jeder weitere ist ohne Wirkung', async () => {
    const { node, pty } = setup()
    pty.kill('hangup')
    pty.kill('hangup')
    pty.kill('force')
    pty.kill('force')
    pty.kill('hangup')
    await pty.started
    await Promise.resolve()
    expect(node.calls.kill).toEqual(['SIGHUP', 'SIGKILL'])
  })

  it('nach dem Ende: kein Signal, kein Schreiben, keine Größe, und kein Fehler', async () => {
    const { node, pty, log } = setup()
    node.emit('exit', { exitCode: 0 })
    pty.kill('hangup')
    pty.kill('force')
    pty.write('x')
    pty.resize(100, 30)
    await pty.started
    await Promise.resolve()
    expect(node.calls).toMatchObject({ kill: [], write: [], resize: [] })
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

  it('shutdown: jedes lebende Terminal endet genau einmal mit host-lost, SIGHUP geht an den Prozess', () => {
    const nodes: ReturnType<typeof fakeNodePty>[] = []
    const log = { error: vi.fn(), info: vi.fn() }
    const port = unixPty(log, (...args) => {
      const node = fakeNodePty()
      nodes.push(node)
      return node.spawn(...args)
    })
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
    expect(nodes.map((node) => node.calls.kill)).toEqual([[], ['SIGHUP']])

    // Das späte Ende des Prozesses und ein zweites shutdown ändern nichts.
    nodes[1]!.emit('exit', { exitCode: 0, signal: 1 })
    port.shutdown()
    expect(livingExits).toHaveLength(1)
  })
})

/** Die Prozesse des Systems für den Adapter: welche Gruppen die Sitzung hat und was SIGKILL bekam. */
function fakeProcesses(groups: readonly number[] = [500, 510]) {
  const calls: { asked: number[]; askedNow: number[]; killed: Array<readonly number[]> } = {
    asked: [],
    askedNow: [],
    killed: []
  }
  let answer!: () => void
  const processes: SessionProcesses = {
    groups(leader) {
      calls.asked.push(leader)
      return new Promise((resolve) => (answer = () => resolve(groups)))
    },
    groupsNow(leader) {
      calls.askedNow.push(leader)
      return groups
    },
    kill: (found) => void calls.killed.push(found)
  }
  return { processes, calls, answer: () => answer() }
}

/** Ein Terminal mit PID 500, wie node-pty es anlegt, und die Prozesse seiner Sitzung. */
function setupSession() {
  const node = fakeNodePty()
  const spawn: NodePtySpawn = (...args) => Object.assign(node.spawn(...args), { pid: 500 })
  const system = fakeProcesses()
  const port = unixPty({ error: vi.fn(), info: vi.fn() }, spawn, system.processes)
  const pty = port.spawn(request)
  const exits: PtyExit[] = []
  pty.onExit((exit) => exits.push(exit))
  return { node, system, port, pty, exits }
}

describe('Prozessbaum unter Unix (terminal/25)', () => {
  it('erst die Gruppen der Sitzung, dann SIGHUP an die Shell, nach 1 s SIGKILL an jede Gruppe', async () => {
    vi.useFakeTimers()
    try {
      const { node, system, pty } = setupSession()
      pty.kill('hangup')
      expect(system.calls.asked).toEqual([500])
      expect(node.calls.kill).toEqual([])
      system.answer()
      await vi.advanceTimersByTimeAsync(0)
      expect(node.calls.kill).toEqual(['SIGHUP'])
      await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS - 1)
      expect(system.calls.killed).toEqual([])
      await vi.advanceTimersByTimeAsync(1)
      expect(system.calls.killed).toEqual([[500, 510]])
    } finally {
      vi.useRealTimers()
    }
  })

  it('endet die Shell schon auf SIGHUP, bekommt die Sitzung trotzdem nach 1 s SIGKILL', async () => {
    vi.useFakeTimers()
    try {
      const { node, system, pty, exits } = setupSession()
      pty.kill('terminate')
      system.answer()
      await vi.advanceTimersByTimeAsync(0)
      node.emit('exit', { exitCode: 0, signal: 15 })
      expect(exits).toMatchObject([{ kind: 'exited', killed: true }])
      await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS)
      expect(system.calls.killed).toEqual([[500, 510]])
    } finally {
      vi.useRealTimers()
    }
  })

  it('force: SIGKILL an die Shell und sofort an jede Gruppe, ohne zweites Mal nach 1 s', async () => {
    vi.useFakeTimers()
    try {
      const { node, system, pty } = setupSession()
      pty.kill('hangup')
      pty.kill('force')
      expect(system.calls.asked).toEqual([500])
      system.answer()
      await vi.advanceTimersByTimeAsync(0)
      expect(node.calls.kill).toEqual(['SIGHUP', 'SIGKILL'])
      expect(system.calls.killed).toEqual([[500, 510]])
      await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS)
      expect(system.calls.killed).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('endet das Terminal von selbst, bleibt, was es gestartet hat: keine Prozessliste, kein SIGKILL', async () => {
    vi.useFakeTimers()
    try {
      const { node, system, port } = setupSession()
      node.emit('exit', { exitCode: 0 })
      await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS * 2)
      port.shutdown()
      expect(system.calls).toEqual({ asked: [], askedNow: [], killed: [] })
    } finally {
      vi.useRealTimers()
    }
  })

  it('shutdown: Gruppen sofort, SIGHUP an die Shell, gleich danach SIGKILL an jede Gruppe, Ende host-lost', () => {
    const { node, system, port, exits } = setupSession()
    port.shutdown()
    expect(system.calls.askedNow).toEqual([500])
    expect(node.calls.kill).toEqual(['SIGHUP'])
    expect(system.calls.killed).toEqual([[500, 510]])
    expect(exits).toEqual([{ kind: 'host-lost' }])
  })

  it('shutdown wartet nicht auf die Sekunde einer beendeten Sitzung: Sie bekommt SIGKILL im Aufruf, nur einmal', async () => {
    vi.useFakeTimers()
    try {
      const { node, system, port, pty } = setupSession()
      pty.kill('hangup')
      system.answer()
      await vi.advanceTimersByTimeAsync(0)
      node.emit('exit', { exitCode: 0, signal: 1 })
      port.shutdown()
      expect(system.calls.killed).toEqual([[500, 510]])
      await vi.advanceTimersByTimeAsync(SESSION_KILL_AFTER_MS)
      expect(system.calls.killed).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })
})
