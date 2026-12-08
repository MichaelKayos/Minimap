import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import type { PtyExit } from '../../../../../src/main/ports/pty'
import { unixPty, type NodePtySpawn } from '../../../../../src/main/adapters/node-pty/unix'

/** node-pty, wie der Adapter es sieht: was ankam, und Ereignisse auf Zuruf. */
function fakeNodePty(options: { resizeThrows?: boolean; killThrows?: boolean } = {}) {
  const events = new EventEmitter()
  const calls: { spawn: unknown[]; kill: Array<string | undefined>; write: string[]; resize: Array<[number, number]> } =
    { spawn: [], kill: [], write: [], resize: [] }
  const spawn: NodePtySpawn = (...args) => {
    calls.spawn.push(args)
    return {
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

const request = { file: '/bin/claude', args: ['attach', 'abc'], cwd: '/projekt', env: { LANG: 'de_DE.UTF-8' }, cols: 80, rows: 24 }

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
    expect(node.calls.spawn).toEqual([[
      '/bin/claude', ['attach', 'abc'],
      { name: 'xterm-256color', cols: 80, rows: 24, cwd: '/projekt', env: { LANG: 'de_DE.UTF-8' } }
    ]])
    await expect(pty.started).resolves.toBe(true)
    expect(port.waitsForExitsOnQuit).toBe(false)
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
})
