import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PtyHandle, PtyPort } from '@src/main/ports/pty'
import { PROCESSES_LIMIT_MS, jobObjectAddon } from '@src/main/adapters/node-pty/win32/pty'
import { type Helper, exited, log, request, requests, watch } from './pty.testutil'

const forks = vi.hoisted(() => [] as unknown[])
const forkOptions = vi.hoisted(() => [] as unknown[])
const forkArgs = vi.hoisted(() => [] as string[][])
/** Lässt den nächsten Start des Helfers scheitern. */
const forkFails = vi.hoisted(() => ({ next: false }))
vi.mock('electron', async () =>
  (await import('./pty.testutil')).forkingElectron({ forks, forkOptions, forkArgs, forkFails })
)
vi.mock('@src/main/adapters/node-pty/win32/process?modulePath', () => ({ default: 'helper.js' }))
vi.mock('@src/shared/util/timing', () => ({
  timeOperation: (_name: string, run: () => unknown) => run()
}))

let port: PtyPort
beforeEach(async () => {
  forks.length = 0
  log.error.mockClear()
  log.info.mockClear()
  vi.resetModules()
  const { windowsPty } = await import('@src/main/adapters/node-pty/win32/pty')
  port = windowsPty(log, '/app/job_object.node')
})

const spawn = (): PtyHandle => port.spawn(request)
const helper = (index = 0): Helper => forks[index] as Helper
/** Die Nummer des zuletzt gestarteten Terminals. */
const lastId = (of = helper()) => requests(of, 'start').at(-1)!.id

describe('Grund und Grenzen des Helfers (Feinschliff 02)', () => {
  it('ein gescheiterter Start ist ein Ende vor der Ausgabe mit Code und steht im Protokoll', async () => {
    const pty = spawn()
    const terminal = watch(pty)
    helper().emit('message', { id: lastId(), ...exited(-1, { beforeOutput: true }) })
    expect(terminal.output).toEqual([])
    expect(terminal.exits).toEqual([{ kind: 'exited', code: -1, beforeOutput: true, killed: false }])
    expect(log.error).toHaveBeenCalledWith('Terminal-Start gescheitert', 'Code -1')
    await expect(pty.started).resolves.toBe(false)
  })

  it('schreibt Version und ConPTY, Absturz-Stack, open-failed und verschluckte Fehler ins Protokoll', () => {
    port.warmUp()
    helper().emit('message', {
      kind: 'hello',
      nodePty: '1.2.0-beta.19',
      conpty: { present: true, path: 'conpty.dll' },
      jobs: { loaded: true }
    })
    expect(log.info).toHaveBeenCalledWith('ConPTY-Helfer gestartet', {
      nodePty: '1.2.0-beta.19',
      conpty: 'mitgeliefert',
      jobObject: 'geladen'
    })
    helper().emit('message', { kind: 'fatal', stack: 'Error: kaputt\n    at x' })
    expect(log.error).toHaveBeenCalledWith('ConPTY-Helfer: Ausnahme', 'Error: kaputt\n    at x')
    const failing = watch(spawn())
    helper().emit('message', { kind: 'open-failed', id: lastId(), error: 'Error: nicht da' })
    expect(log.error).toHaveBeenCalledWith('Terminal öffnen', 'Error: nicht da')
    expect(failing.exits).toEqual([{ kind: 'open-failed', error: 'Error: nicht da' }])
    watch(spawn())
    helper().emit('message', { id: lastId(), ...exited(0), swallowed: { write: 2 } })
    expect(log.error).toHaveBeenCalledWith('ConPTY-Helfer: verschluckte Fehler', 'write 2')
  })

  it('protokolliert ein fehlendes mitgeliefertes ConPTY genau einmal, auch bei mehreren Meldungen', () => {
    port.warmUp()
    helper().emit('message', { kind: 'conpty-missing', path: 'C:/app/conpty.dll' })
    helper().emit('message', { kind: 'conpty-missing', path: 'C:/app/conpty.dll' })
    const missing = log.error.mock.calls.filter(([name]) => String(name).startsWith('Mitgeliefertes ConPTY fehlt'))
    expect(missing).toEqual([
      ['Mitgeliefertes ConPTY fehlt, Terminals laufen mit dem eingebauten', 'C:/app/conpty.dll']
    ])
  })

  it('nennt ein fehlendes mitgeliefertes ConPTY beim Start und meldet es danach nur einmal', () => {
    port.warmUp()
    helper().emit('message', {
      kind: 'hello',
      nodePty: '1.2.0-beta.19',
      conpty: { present: false, path: 'conpty.dll' },
      jobs: { loaded: true }
    })
    expect(log.info).toHaveBeenCalledWith('ConPTY-Helfer gestartet', {
      nodePty: '1.2.0-beta.19',
      conpty: 'eingebaut',
      missing: 'conpty.dll',
      jobObject: 'geladen'
    })
    helper().emit('message', { kind: 'conpty-missing', path: 'conpty.dll' })
    helper().emit('message', { kind: 'conpty-missing', path: 'conpty.dll' })
    const missing = log.error.mock.calls.filter(
      ([name]) => name === 'Mitgeliefertes ConPTY fehlt, Terminals laufen mit dem eingebauten'
    )
    expect(missing).toEqual([['Mitgeliefertes ConPTY fehlt, Terminals laufen mit dem eingebauten', 'conpty.dll']])
  })

  it('gibt dem Helfer den Pfad zum Addon des Job-Objekts mit; fehlt es, steht das im Protokoll (terminal/25)', () => {
    port.warmUp()
    expect(forkArgs.at(-1)).toEqual(['/app/job_object.node'])
    helper().emit('message', {
      kind: 'hello',
      nodePty: '1.2.0-beta.19',
      conpty: { present: true, path: 'conpty.dll' },
      jobs: { loaded: false, reason: 'unloadable', detail: 'job_object.node: kaputt' }
    })
    expect(log.info).toHaveBeenCalledWith(
      'ConPTY-Helfer gestartet',
      expect.objectContaining({ jobObject: 'unloadable' })
    )
    expect(log.error).toHaveBeenCalledWith('Job-Objekt fehlt, Prozessbäume enden nicht ganz', 'job_object.node: kaputt')
  })

  it('der Pfad zum Addon beim Entwickeln: der Prebuild im Repository', () => {
    const bundled = (...parts: string[]) => ['/app', ...parts].join('/')
    const prebuild = '/app/native/job-object/prebuilds/win32-x64/job_object.node'
    expect(jobObjectAddon({ packaged: false, bundled }, (path) => path === prebuild)).toBe(prebuild)
    // Fehlt er überall, der erste Pfad, damit das Protokoll ihn nennt.
    expect(jobObjectAddon({ packaged: false, bundled }, () => false)).toBe(prebuild)
  })

  it('der Pfad zum Addon in den Builds für E2E: Der Ordner der App ist `out-e2e/main`, das Repository zwei Ebenen darüber', () => {
    const bundled = (...parts: string[]) => ['/repo/out-e2e/main', ...parts].join('/')
    const prebuild = '/repo/out-e2e/main/../../native/job-object/prebuilds/win32-x64/job_object.node'
    expect(jobObjectAddon({ packaged: false, bundled }, (path) => path === prebuild)).toBe(prebuild)
  })

  it('ignoriert Nachrichten für ein unbekanntes Terminal', () => {
    const terminal = watch(spawn())
    helper().emit('message', { kind: 'data', id: -1, data: 'fremd' })
    expect(terminal.output).toEqual([])
  })

  it('nennt beim Absturz Code und das Ende von stderr', () => {
    port.warmUp()
    helper().stderr.emit('data', Buffer.from('a'.repeat(5_000)))
    helper().stderr.emit('data', Buffer.from('\nFATAL: zuletzt'))
    helper().emit('exit', 3)
    const [operation, details] = log.error.mock.calls.find(([name]) => name === 'ConPTY-Helfer unerwartet beendet')!
    expect(operation).toBe('ConPTY-Helfer unerwartet beendet')
    expect(details).toMatch(/^Code 3, 0 Terminals, stderr: a+\nFATAL: zuletzt$/)
    expect(details.length).toBeLessThan(2_200)
  })

  it('hängt ein Start 30 s, endet er mit start-timeout, der Helfer endet und die übrigen Terminals melden host-lost', () => {
    vi.useFakeTimers()
    const first = watch(spawn())
    helper().emit('message', { kind: 'started', id: lastId() })
    vi.advanceTimersByTime(29_000)
    const second = watch(spawn())
    vi.advanceTimersByTime(1_000)
    expect(helper().kill).not.toHaveBeenCalled()
    vi.advanceTimersByTime(29_000)
    expect(helper().kill).toHaveBeenCalledOnce()
    expect(second.output).toEqual([])
    expect(second.exits).toEqual([{ kind: 'start-timeout' }])
    helper().emit('exit', 1)
    vi.useRealTimers()
    expect(first.exits).toEqual([{ kind: 'host-lost' }])
    expect(second.exits).toEqual([{ kind: 'start-timeout' }])
  })

  it('Nachrichten eines alten Helfers erreichen die Terminals des neuen nicht', () => {
    vi.useFakeTimers()
    port.warmUp()
    vi.advanceTimersByTime(5_000)
    helper().emit('exit', 1)
    vi.useRealTimers()
    const terminal = watch(spawn())
    const id = lastId(helper(1))
    helper(0).emit('message', { kind: 'data', id, data: 'alt' })
    helper(0).emit('message', { id, ...exited(0) })
    helper(1).emit('message', { kind: 'data', id, data: 'neu' })
    expect(terminal).toEqual({ output: ['neu'], exits: [] })
  })

  it('Ausgabe, Tippen und Größe gehen durch, nach dem Ende nicht mehr', () => {
    const pty = spawn()
    const terminal = watch(pty)
    const id = lastId()
    helper().emit('message', { kind: 'started', id })
    helper().emit('message', { kind: 'data', id, data: 'Hallo' })
    pty.write('x')
    pty.resize(100, 30)
    helper().emit('message', { id, ...exited(0) })
    pty.write('y')
    pty.resize(10, 10)
    pty.kill('terminate')
    expect(terminal.output).toEqual(['Hallo'])
    expect(helper().postMessage.mock.calls.map(([message]) => (message as { kind: string }).kind)).toEqual([
      'start',
      'write',
      'resize'
    ])
  })
})

describe('Prozesse unter dem Terminal (terminal/49) aus seinem Job-Objekt (terminal/25)', () => {
  const lastQuestion = () =>
    helper()
      .postMessage.mock.calls.map(([message]) => message)
      .filter((message) => message.kind === 'processes')
      .at(-1) as { id: number; request: number } | undefined

  it('fragt den Helfer mit der Nummer des Terminals und gibt die Nachkommen zurück', async () => {
    const pty = spawn()
    const asked = pty.processes()
    const question = lastQuestion()
    expect(question?.id).toBe(lastId())
    const processes = [{ command: 'node.exe' }]
    helper().emit('message', { kind: 'processes', request: question!.request, processes })
    await expect(asked).resolves.toEqual(processes)
  })

  it('ohne Job-Objekt antwortet der Helfer ohne Liste: nicht feststellbar', async () => {
    const pty = spawn()
    const asked = pty.processes()
    helper().emit('message', { kind: 'processes', request: lastQuestion()!.request })
    await expect(asked).resolves.toBeUndefined()
  })

  it('nach dem Ende keine, ohne Frage an den Helfer', async () => {
    const pty = spawn()
    helper().emit('message', { ...exited(0), id: lastId() })
    const before = helper().postMessage.mock.calls.length
    expect(await pty.processes()).toEqual([])
    expect(helper().postMessage.mock.calls).toHaveLength(before)
  })

  it('ohne Antwort binnen 2 s und nach dem Ende des Helfers: nicht feststellbar', async () => {
    vi.useFakeTimers()
    try {
      const pty = spawn()
      const late = pty.processes()
      await vi.advanceTimersByTimeAsync(PROCESSES_LIMIT_MS)
      await expect(late).resolves.toBeUndefined()
      const lost = pty.processes()
      helper().emit('exit', 1)
      await expect(lost).resolves.toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })
})
