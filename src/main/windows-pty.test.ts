import { EventEmitter } from 'node:events'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CONNECTION_LOST_EXIT_CODE } from '../shared/terminal'

type Helper = EventEmitter & { postMessage: ReturnType<typeof vi.fn>; kill: ReturnType<typeof vi.fn>; stderr: EventEmitter }
const forks = vi.hoisted(() => [] as unknown[])
const forkOptions = vi.hoisted(() => [] as unknown[])
vi.mock('electron', () => ({
  utilityProcess: {
    fork: (_path: string, _args: string[], options: unknown) => {
      forkOptions.push(options)
      const process = Object.assign(new EventEmitter(), { postMessage: vi.fn(), kill: vi.fn(), stderr: new EventEmitter() })
      forks.push(process)
      return process
    }
  }
}))
vi.mock('./windows-pty-process?modulePath', () => ({ default: 'helper.js' }))
vi.mock('../shared/timing', () => ({ timeOperation: (_name: string, run: () => unknown) => run() }))
const log = vi.hoisted(() => ({ logError: vi.fn(), logInfo: vi.fn() }))
vi.mock('./logger', () => log)

let windowsPty: typeof import('./windows-pty')
beforeEach(async () => {
  forks.length = 0
  log.logError.mockClear()
  log.logInfo.mockClear()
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
  it('liest nur stderr des Helfers; stdout geht nirgends hin und kann nicht volllaufen (Nachlauf 02)', () => {
    forkOptions.length = 0
    windowsPty.startPtyHelper()
    expect(forkOptions[0]).toMatchObject({ stdio: ['ignore', 'ignore', 'pipe'] })
  })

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

  it('startet den Helfer neu, wenn drei Terminals in Folge nicht aufgehen (Nachlauf 02)', () => {
    windowsPty.startPtyHelper()
    const open = () => {
      windowsPty.spawnWindowsPty('claude', [], {})
      return requests(helper(), 'start').at(-1)!.id
    }
    // Ein gelungener Start dazwischen setzt die Zählung zurück.
    helper().emit('message', { kind: 'open-failed', id: open(), error: 'EINVAL' })
    helper().emit('message', { kind: 'open-failed', id: open(), error: 'EINVAL' })
    helper().emit('message', { kind: 'started', id: open() })
    helper().emit('message', { kind: 'open-failed', id: open(), error: 'EINVAL' })
    helper().emit('message', { kind: 'open-failed', id: open(), error: 'EINVAL' })
    expect(helper().kill).not.toHaveBeenCalled()
    helper().emit('message', { kind: 'open-failed', id: open(), error: 'EINVAL' })
    expect(helper().kill).toHaveBeenCalledOnce()
    expect(log.logError).toHaveBeenCalledWith('ConPTY-Helfer wird neu gestartet', expect.stringContaining('3'))
  })

  it('beim Beenden der App startet der Helfer nicht neu', () => {
    windowsPty.startPtyHelper()
    windowsPty.stopPtyHelper()
    expect(helper().kill).toHaveBeenCalledOnce()
    helper().emit('exit', 0)
    expect(forks).toHaveLength(1)
  })
})

describe('Grund und Grenzen des Helfers (Feinschliff 02)', () => {
  it('ein gescheiterter Start zeigt „Start gescheitert“ mit Code und steht im Protokoll', () => {
    const terminal = watch(windowsPty.spawnWindowsPty('claude', ['attach', 'x'], {}))
    const [id] = requests(helper(), 'start').map(({ id }) => id)
    helper().emit('message', { kind: 'start-failed', id, exitCode: -1 })
    helper().emit('message', { kind: 'exit', id, exitCode: -1 })
    expect(terminal.output).toEqual(['Das Terminal konnte nicht gestartet werden (Code -1).\r\n'])
    expect(terminal.exits).toEqual([-1])
    expect(log.logError).toHaveBeenCalledWith('Terminal-Start gescheitert', 'Code -1')
  })

  it('schreibt Version und ConPTY, Absturz-Stack, open-failed und verschluckte Fehler ins Protokoll', () => {
    windowsPty.startPtyHelper()
    helper().emit('message', { kind: 'hello', nodePty: '1.2.0-beta.19', conpty: { present: true, path: 'conpty.dll' } })
    expect(log.logInfo).toHaveBeenCalledWith('ConPTY-Helfer gestartet', { nodePty: '1.2.0-beta.19', conpty: 'mitgeliefert' })
    helper().emit('message', { kind: 'fatal', stack: 'Error: kaputt\n    at x' })
    expect(log.logError).toHaveBeenCalledWith('ConPTY-Helfer: Ausnahme', 'Error: kaputt\n    at x')
    watch(windowsPty.spawnWindowsPty('claude', [], {}))
    const [id] = requests(helper(), 'start').map(({ id }) => id)
    helper().emit('message', { kind: 'open-failed', id, error: 'Error: nicht da' })
    expect(log.logError).toHaveBeenCalledWith('Terminal öffnen', 'Error: nicht da')
    helper().emit('message', { kind: 'exit', id, exitCode: 0, swallowed: { write: 2 } })
    expect(log.logError).toHaveBeenCalledWith('ConPTY-Helfer: verschluckte Fehler', 'write 2')
  })

  it('protokolliert ein fehlendes mitgeliefertes ConPTY genau einmal, auch bei mehreren Meldungen', () => {
    windowsPty.startPtyHelper()
    helper().emit('message', { kind: 'conpty-missing', path: 'C:/app/conpty.dll' })
    helper().emit('message', { kind: 'conpty-missing', path: 'C:/app/conpty.dll' })
    const missing = log.logError.mock.calls.filter(([name]) => String(name).startsWith('Mitgeliefertes ConPTY fehlt'))
    expect(missing).toEqual([['Mitgeliefertes ConPTY fehlt, Terminals laufen mit dem eingebauten', 'C:/app/conpty.dll']])
  })

  it('nennt ein fehlendes mitgeliefertes ConPTY beim Start und meldet es danach nur einmal', () => {
    windowsPty.startPtyHelper()
    helper().emit('message', { kind: 'hello', nodePty: '1.2.0-beta.19', conpty: { present: false, path: 'conpty.dll' } })
    expect(log.logInfo).toHaveBeenCalledWith('ConPTY-Helfer gestartet', {
      nodePty: '1.2.0-beta.19',
      conpty: 'eingebaut',
      missing: 'conpty.dll'
    })
    helper().emit('message', { kind: 'conpty-missing', path: 'conpty.dll' })
    helper().emit('message', { kind: 'conpty-missing', path: 'conpty.dll' })
    const missing = log.logError.mock.calls.filter(([name]) => name === 'Mitgeliefertes ConPTY fehlt, Terminals laufen mit dem eingebauten')
    expect(missing).toEqual([['Mitgeliefertes ConPTY fehlt, Terminals laufen mit dem eingebauten', 'conpty.dll']])
  })

  it('ignoriert Nachrichten für ein unbekanntes Terminal', () => {
    const terminal = watch(windowsPty.spawnWindowsPty('claude', [], {}))
    helper().emit('message', { kind: 'data', id: -1, data: 'fremd' })
    expect(terminal.output).toEqual([])
  })

  it('nennt beim Absturz Code und das Ende von stderr', () => {
    windowsPty.startPtyHelper()
    helper().stderr.emit('data', Buffer.from('a'.repeat(5_000)))
    helper().stderr.emit('data', Buffer.from('\nFATAL: zuletzt'))
    helper().emit('exit', 3)
    const [operation, details] = log.logError.mock.calls.find(([name]) => name === 'ConPTY-Helfer unerwartet beendet')!
    expect(operation).toBe('ConPTY-Helfer unerwartet beendet')
    expect(details).toMatch(/^Code 3, 0 Terminals, stderr: a+\nFATAL: zuletzt$/)
    expect(details.length).toBeLessThan(2_200)
  })

  it('hängt ein Start 30 s, endet der Helfer und alle Terminals melden „Verbindung verloren“', () => {
    vi.useFakeTimers()
    const first = watch(windowsPty.spawnWindowsPty('claude', [], {}))
    const [a] = requests(helper(), 'start').map(({ id }) => id)
    helper().emit('message', { kind: 'started', id: a })
    vi.advanceTimersByTime(29_000)
    const second = watch(windowsPty.spawnWindowsPty('claude', [], {}))
    vi.advanceTimersByTime(1_000)
    expect(helper().kill).not.toHaveBeenCalled()
    vi.advanceTimersByTime(29_000)
    expect(helper().kill).toHaveBeenCalledOnce()
    expect(second.output).toEqual(['Zeitlimit beim Verbinden des Terminals überschritten.\r\n'])
    expect(second.exits).toEqual([1])
    helper().emit('exit', 1)
    vi.useRealTimers()
    expect(first.exits).toEqual([CONNECTION_LOST_EXIT_CODE])
    expect(second.exits).toEqual([1])
  })

  it('Nachrichten eines alten Helfers erreichen die Terminals des neuen nicht', () => {
    vi.useFakeTimers()
    windowsPty.startPtyHelper()
    vi.advanceTimersByTime(5_000)
    helper().emit('exit', 1)
    vi.useRealTimers()
    const terminal = watch(windowsPty.spawnWindowsPty('claude', [], {}))
    const [id] = requests(helper(1), 'start').map(({ id }) => id)
    helper(0).emit('message', { kind: 'data', id, data: 'alt' })
    helper(0).emit('message', { kind: 'exit', id, exitCode: 0 })
    helper(1).emit('message', { kind: 'data', id, data: 'neu' })
    expect(terminal).toEqual({ output: ['neu'], exits: [] })
  })
})
