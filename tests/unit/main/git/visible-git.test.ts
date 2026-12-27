import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runVisibleGit, type VisibleGitParts } from '@src/main/git/visible-git'
import { fakePtyPort } from '@tests/fakes/pty'

const git = { file: '/usr/bin/git', args: [], env: { PATH: '/bin', UNSET: undefined }, name: 'git' }

function setup({ command }: { command: Awaited<ReturnType<VisibleGitParts['gitTerminal']>> } = { command: git }) {
  const ptys = fakePtyPort({ onKill: (pty) => pty.exit({ code: 143 }) })
  const events: string[] = []
  const run = runVisibleGit({ pty: ptys.port, gitTerminal: async () => command, quietMs: 1_000 }, '/repo', ['fetch'], {
    output: (data) => events.push(`output:${data}`),
    prompt: () => events.push('prompt')
  })
  return { ptys, events, run }
}

/** Bis `gitTerminal` geantwortet und die PTY gestartet ist. */
const started = () => vi.advanceTimersByTimeAsync(0)

describe('git sichtbar in node-pty (I6)', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('startet git im Hauptordner mit der Umgebung einer Shell und dem ganzen Prozessbaum', async () => {
    const { ptys, run } = setup()
    await started()
    expect(ptys.last().request).toMatchObject({
      file: '/usr/bin/git',
      args: ['fetch'],
      cwd: '/repo',
      env: { PATH: '/bin' },
      tree: 'session'
    })
    expect(ptys.last().request.env).not.toHaveProperty('UNSET')
    ptys.last().output('From x\r\n')
    ptys.last().exit({ code: 0 })
    expect(await run.done).toEqual({ exitCode: 0, output: 'From x\r\n' })
  })

  it('ohne Abfrage bleibt das Terminal zu, auch bei Fortschritt mit \\r', async () => {
    const { ptys, events, run } = setup()
    await started()
    ptys.last().output('Receiving objects:  45% (450/1000)\r')
    await vi.advanceTimersByTimeAsync(5_000)
    ptys.last().exit({ code: 0 })
    await run.done
    expect(events).not.toContain('prompt')
  })

  it('eine bekannte Abfrage öffnet das Terminal sofort, einmal; die Eingabe geht an git', async () => {
    const { ptys, events, run } = setup()
    await started()
    ptys.last().output("Username for 'https://github.com': ")
    expect(events).toEqual(["output:Username for 'https://github.com': ", 'prompt'])
    run.input('me\r')
    ptys.last().output("me\r\nPassword for 'https://me@github.com': ")
    expect(events.filter((event) => event === 'prompt')).toHaveLength(1)
    expect(ptys.last().written).toEqual(['me\r'])
  })

  it('eine angefangene Zeile gilt erst nach der Ruhe als Abfrage, neue Ausgabe setzt die Ruhe zurück', async () => {
    const { ptys, events } = setup()
    await started()
    ptys.last().output('Code eingeben > ')
    await vi.advanceTimersByTimeAsync(900)
    ptys.last().output('')
    ptys.last().output('nochmal > ')
    await vi.advanceTimersByTimeAsync(900)
    expect(events).not.toContain('prompt')
    await vi.advanceTimersByTimeAsync(200)
    expect(events).toContain('prompt')
  })

  it('endet git vor der Ruhe, kommt keine Abfrage', async () => {
    const { ptys, events, run } = setup()
    await started()
    ptys.last().output('fatal: kaputt')
    ptys.last().exit({ code: 128 })
    expect(await run.done).toEqual({ exitCode: 128, output: 'fatal: kaputt' })
    await vi.advanceTimersByTimeAsync(5_000)
    expect(events).not.toContain('prompt')
  })

  it('Abbrechen nach Start beendet den Prozessbaum und meldet die Unterbrechung', async () => {
    const { ptys, run } = setup()
    await started()
    run.cancel()
    expect(ptys.last().kills).toEqual(['terminate'])
    expect(await run.done).toEqual({ reason: 'interrupted' })
  })

  it('Abbrechen vor dem Start startet nichts', async () => {
    const { ptys, run } = setup()
    run.cancel()
    expect(await run.done).toEqual({ reason: 'cancelled' })
    expect(ptys.spawned).toEqual([])
  })

  it('verlorener Helfer mit bestätigtem Wurzelende lässt den Git-Ausgang offen', async () => {
    const { ptys, run } = setup()
    const spawn = ptys.port.spawn.bind(ptys.port)
    ptys.port.spawn = (request) => {
      const handle = spawn(request)
      const listen = handle.onExit.bind(handle)
      handle.onExit = (listener) => listen((exit) => listener(exit, 'root-exited'))
      return handle
    }
    await started()
    ptys.last().exit({ kind: 'host-lost' })
    expect(await run.done).toEqual({ reason: 'lost' })
  })
  it('ohne git: missing; ohne PTY: failed', async () => {
    expect(await setup({ command: undefined }).run.done).toEqual({ reason: 'missing' })
    const { ptys, run } = setup()
    await started()
    ptys.last().exit({ kind: 'open-failed', error: 'x' })
    expect(await run.done).toEqual({ reason: 'failed' })
  })

  it('die Größe aus der Oberfläche gilt auch für den Start', async () => {
    const { ptys, run } = setup()
    run.resize(80, 20)
    await started()
    expect(ptys.last().request).toMatchObject({ cols: 80, rows: 20 })
    run.resize(90, 10)
    expect(ptys.last().resized).toEqual([[90, 10]])
  })
})
