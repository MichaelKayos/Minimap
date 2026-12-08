import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { CONNECTION_LOST_EXIT_CODE } from '../../../shared/terminal'
import type { PtyExit } from '../../ports/pty'
import { windowsTransitionPty, type HelperPty, type WindowsPtyHelper } from './win32-transition'

/**
 * Ein falscher PTY-Helfer, so wie `spawnWindowsPty` sich verhält: Das erste
 * `kill()` schickt `kill`, jedes weitere `force`; nach dem Ende geht nichts mehr hinaus.
 */
function fakeHelper() {
  const sent: string[] = []
  const events = new EventEmitter()
  let markReady!: (running: boolean) => void
  let killed = false
  let exited = false
  const spawn = vi.fn((): HelperPty => ({
    ready: new Promise<boolean>((resolve) => (markReady = resolve)),
    write: (data) => void (exited || sent.push(`write ${data}`)),
    resize: (cols, rows) => void (exited || sent.push(`resize ${cols}x${rows}`)),
    kill() {
      if (!exited) sent.push(killed ? 'force' : 'kill')
      killed = true
    },
    onData: (listener) => {
      events.on('data', listener)
      return { dispose: () => void events.off('data', listener) }
    },
    onExit: (listener) => {
      events.on('exit', listener)
      return { dispose: () => void events.off('exit', listener) }
    }
  }))
  const helper: WindowsPtyHelper = { spawn, start: vi.fn(), stop: vi.fn() }
  return {
    helper,
    spawn,
    sent,
    ready: (running = true) => markReady(running),
    data: (text: string) => events.emit('data', text),
    exit(exit: { exitCode: number; signal?: number }) {
      exited = true
      markReady(false)
      events.emit('exit', exit)
    }
  }
}

const request = { file: 'C:\\claude.exe', args: ['attach', 'abc'], cwd: 'C:\\projekt', env: { TERM: 'xterm-256color' }, cols: 80, rows: 24 }

function setup() {
  const fake = fakeHelper()
  const log = { error: vi.fn() }
  const port = windowsTransitionPty(fake.helper, log)
  const pty = port.spawn(request)
  const exits: PtyExit[] = []
  pty.onExit((exit) => exits.push(exit))
  return { fake, log, port, pty, exits }
}

/** Lässt wartende `then` laufen. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe('Übergang: Windows-Helfer am PTY-Port', () => {
  it('startet im Helfer mit Befehl, Ordner, Umgebung und Größe', () => {
    const { fake } = setup()
    expect(fake.spawn).toHaveBeenCalledWith('C:\\claude.exe', ['attach', 'abc'],
      { name: 'xterm-256color', cols: 80, rows: 24, cwd: 'C:\\projekt', env: { TERM: 'xterm-256color' } })
  })

  it('warmUp, shutdown und waitsForExitsOnQuit gehen an den Helfer', () => {
    const { fake, port } = setup()
    port.warmUp()
    port.shutdown()
    expect(fake.helper.start).toHaveBeenCalledOnce()
    expect(fake.helper.stop).toHaveBeenCalledOnce()
    expect(port.waitsForExitsOnQuit).toBe(true)
  })

  it('hangup und terminate sind dasselbe erste kill, force das zweite', async () => {
    const { fake, pty } = setup()
    fake.ready()
    pty.kill('hangup')
    pty.kill('terminate')
    expect(fake.sent).toEqual(['kill'])
    pty.kill('force')
    await settle()
    expect(fake.sent).toEqual(['kill', 'force'])
  })

  it('jede Art wirkt nur einmal: nie ein drittes kill (node-pty #983)', async () => {
    const { fake, pty } = setup()
    fake.ready()
    pty.kill('terminate')
    pty.kill('terminate')
    pty.kill('force')
    pty.kill('force')
    pty.kill('hangup')
    await settle()
    expect(fake.sent).toEqual(['kill', 'force'])
  })

  it('force ohne vorheriges Schließen schließt erst und beendet dann', async () => {
    const { fake, pty } = setup()
    fake.ready()
    pty.kill('force')
    await settle()
    expect(fake.sent).toEqual(['kill', 'force'])
  })

  it('force wartet auf started', async () => {
    const { fake, pty } = setup()
    pty.kill('hangup')
    pty.kill('force')
    await settle()
    expect(fake.sent).toEqual(['kill'])
    fake.ready()
    await settle()
    expect(fake.sent).toEqual(['kill', 'force'])
  })

  it('ging das Terminal nie auf, ist started false und force schickt nichts', async () => {
    const { fake, pty, exits } = setup()
    pty.kill('force')
    fake.exit({ exitCode: 1 })
    await expect(pty.started).resolves.toBe(false)
    await settle()
    expect(fake.sent).toEqual([])
    expect(exits).toEqual([{ kind: 'exited', code: 1, beforeOutput: true, killed: true }])
  })

  it('eine verlorene Verbindung zum Helfer ist host-lost', () => {
    const { fake, exits } = setup()
    fake.ready()
    fake.data('Verbindung verloren')
    fake.exit({ exitCode: CONNECTION_LOST_EXIT_CODE })
    expect(exits).toEqual([{ kind: 'host-lost' }])
  })

  it('Ausgabe, Tippen und Größe gehen durch, nach dem Ende nicht mehr', () => {
    const { fake, pty, exits } = setup()
    const data: string[] = []
    pty.onData((text) => data.push(text))
    fake.ready()
    fake.data('Hallo')
    pty.write('x')
    pty.resize(100, 30)
    fake.exit({ exitCode: 0 })
    pty.write('y')
    pty.resize(10, 10)
    expect(data).toEqual(['Hallo'])
    expect(fake.sent).toEqual(['write x', 'resize 100x30'])
    expect(exits).toEqual([{ kind: 'exited', code: 0, beforeOutput: false, killed: false }])
  })
})
