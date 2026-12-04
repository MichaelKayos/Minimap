import { EventEmitter } from 'node:events'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CONNECTION_LOST_EXIT_CODE } from '../shared/terminal'

type Helper = EventEmitter & { postMessage: ReturnType<typeof vi.fn>; kill: ReturnType<typeof vi.fn> }
const forks = vi.hoisted(() => [] as unknown[])
vi.mock('electron', () => ({
  utilityProcess: {
    fork: () => {
      const process = Object.assign(new EventEmitter(), { postMessage: vi.fn(), kill: vi.fn() })
      forks.push(process)
      return process
    }
  }
}))
vi.mock('./windows-pty-process?modulePath', () => ({ default: 'helper.js' }))
vi.mock('./performance', () => ({ timeOperation: (_name: string, run: () => unknown) => run() }))
vi.mock('./logger', () => ({ logError: vi.fn() }))

let windowsPty: typeof import('./windows-pty')
beforeEach(async () => {
  forks.length = 0
  vi.resetModules()
  windowsPty = await import('./windows-pty')
})

const helper = (index = 0): Helper => forks[index] as Helper
/** Was das Terminal mit dieser Nummer an den Helfer geschickt hat. */
const requests = (of: Helper, kind: string) =>
  of.postMessage.mock.calls.map(([message]) => message as { kind: string; id: number }).filter((message) => message.kind === kind)

function watch(pty: ReturnType<typeof windowsPty.spawnWindowsPty>) {
  const output: string[] = []
  const exits: number[] = []
  pty.onData((data) => output.push(data))
  pty.onExit(({ exitCode }) => exits.push(exitCode))
  return { output, exits }
}

describe('Ein Helfer für alle Terminals', () => {
  it('steht schon vor dem ersten Terminal bereit und bleibt einer', () => {
    windowsPty.startPtyHelper()
    expect(forks).toHaveLength(1)
    windowsPty.spawnWindowsPty('claude', ['attach', 'a'], {})
    windowsPty.spawnWindowsPty('claude', ['attach', 'b'], {})
    expect(forks).toHaveLength(1)
    const ids = requests(helper(), 'start').map(({ id }) => id)
    expect(new Set(ids).size).toBe(2)
  })

  it('verteilt Ausgabe und Ende nach der Nummer', () => {
    const first = watch(windowsPty.spawnWindowsPty('claude', [], {}))
    const second = watch(windowsPty.spawnWindowsPty('claude', [], {}))
    const [a, b] = requests(helper(), 'start').map(({ id }) => id)
    helper().emit('message', { kind: 'data', id: b, data: 'zwei' })
    helper().emit('message', { kind: 'data', id: a, data: 'eins' })
    helper().emit('message', { kind: 'exit', id: a, exitCode: 0 })
    expect(first).toEqual({ output: ['eins'], exits: [0] })
    expect(second).toEqual({ output: ['zwei'], exits: [] })
    expect(helper().kill).not.toHaveBeenCalled()
  })

  it('beim zweiten kill: Prozess beenden lassen, nicht noch einmal die PTY und nicht den Helfer', () => {
    const pty = windowsPty.spawnWindowsPty('claude', [], {})
    pty.kill()
    pty.kill()
    expect(requests(helper(), 'kill')).toHaveLength(1)
    expect(requests(helper(), 'force')).toHaveLength(1)
    expect(helper().kill).not.toHaveBeenCalled()
  })

  it('endet der Helfer, enden alle Terminals mit Meldung, und ein neues Anhängen geht danach', () => {
    vi.useFakeTimers()
    const first = watch(windowsPty.spawnWindowsPty('claude', [], {}))
    const second = watch(windowsPty.spawnWindowsPty('claude', [], {}))
    const [a] = requests(helper(), 'start').map(({ id }) => id)
    helper().emit('message', { kind: 'started', id: a })
    vi.advanceTimersByTime(5_000)
    helper().emit('exit', 1)
    vi.useRealTimers()
    for (const terminal of [first, second]) {
      expect(terminal.output).toEqual(['\r\nDie Terminalverbindung ist abgebrochen.\r\n'])
      expect(terminal.exits).toEqual([CONNECTION_LOST_EXIT_CODE])
    }
    // Der Helfer startet neu und nimmt das nächste Terminal.
    expect(forks).toHaveLength(2)
    const third = watch(windowsPty.spawnWindowsPty('claude', [], {}))
    const [c] = requests(helper(1), 'start').map(({ id }) => id)
    helper(1).emit('message', { kind: 'data', id: c, data: 'wieder da' })
    expect(third.output).toEqual(['wieder da'])
  })

  it('stürzt er gleich nach dem Start ab, startet er erst mit dem nächsten Terminal neu', () => {
    const first = watch(windowsPty.spawnWindowsPty('claude', [], {}))
    helper().emit('exit', 1)
    expect(first.exits).toEqual([CONNECTION_LOST_EXIT_CODE])
    expect(forks).toHaveLength(1)
    windowsPty.spawnWindowsPty('claude', [], {})
    expect(forks).toHaveLength(2)
  })

  it('beim Beenden der App startet der Helfer nicht neu', () => {
    windowsPty.startPtyHelper()
    windowsPty.stopPtyHelper()
    expect(helper().kill).toHaveBeenCalledOnce()
    helper().emit('exit', 0)
    expect(forks).toHaveLength(1)
  })
})
