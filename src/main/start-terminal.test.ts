import { EventEmitter } from 'node:events'
import type { WebContents } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { newSession } from '../shared/contract/new-session'
import { endScopeOf } from './ipc/window-scope'
import {
  COLLECTED_LIMIT,
  closeStartTerminal,
  resizeStartTerminal,
  runInStartTerminal,
  writeStartTerminal
} from './start-terminal'
import type { TerminalSpawner } from './terminals'

vi.mock('./logger', () => ({ logError: vi.fn() }))

let nextId = 1

/** Ein Fenster, das sich merkt, was es bekommen hat. */
function window() {
  const sent: { channel: string; value: unknown }[] = []
  const owner = Object.assign(new EventEmitter(), {
    id: nextId++,
    isDestroyed: () => false,
    send: (channel: string, value: unknown) => void sent.push({ channel, value })
  })
  return { owner: owner as unknown as WebContents & EventEmitter, sent }
}

/** Eine PTY, deren Ausgabe und Ende der Test bestimmt. */
function fakePty() {
  const emitter = new EventEmitter()
  const pty = {
    write: vi.fn(),
    resize: vi.fn(),
    kill: vi.fn(() => emitter.emit('exit', { exitCode: 1, signal: 0 })),
    onData: (listener: (data: string) => void) => {
      emitter.on('data', listener)
      return { dispose: () => {} }
    },
    onExit: (listener: (exit: { exitCode: number; signal?: number }) => void) => {
      emitter.on('exit', listener)
      return { dispose: () => {} }
    }
  }
  const spawn = vi.fn(() => pty) as unknown as TerminalSpawner & ReturnType<typeof vi.fn>
  return { pty, spawn, emit: (event: string, value: unknown) => emitter.emit(event, value) }
}

const platform = {
  canSignalTerminalProcess: false,
  claudeTerminal: (args: readonly string[]) => ({
    file: 'claude',
    args: [...args],
    env: {},
    outputFilter: (forward: (data: string) => void) => ({ receive: forward, release() {} })
  })
}
const size = { cols: 100, rows: 30 }

describe('claude --bg im Terminal des Fensters', () => {
  it('zeigt die Ausgabe nur diesem Fenster und liefert sie am Ende zurück', async () => {
    const { owner, sent } = window()
    const other = window()
    const { pty, spawn, emit } = fakePty()
    const run = runInStartTerminal(platform, ['--bg'], 'C:\\projekt', size, owner, 7, spawn)
    expect(spawn).toHaveBeenCalledWith('claude', ['--bg'], expect.objectContaining({ cwd: 'C:\\projekt', cols: 100, rows: 30 }))

    emit('data', 'Trust this folder?')
    writeStartTerminal(other.owner, 7, '\r')
    resizeStartTerminal(other.owner, 7, { cols: 10, rows: 10 })
    expect(pty.write).not.toHaveBeenCalled()
    expect(pty.resize).not.toHaveBeenCalled()
    writeStartTerminal(owner, 7, '\r')
    resizeStartTerminal(owner, 7, { cols: 120, rows: 40 })
    expect(pty.write).toHaveBeenCalledExactlyOnceWith('\r')
    expect(pty.resize).toHaveBeenCalledExactlyOnceWith(120, 40)

    emit('data', 'backgrounded · abc')
    emit('exit', { exitCode: 0 })
    await expect(run).resolves.toEqual({ stdout: 'Trust this folder?backgrounded · abc', stderr: '', exitCode: 0 })
    expect(sent).toEqual([
      { channel: newSession.terminalData.channel, value: { requestId: 7, data: 'Trust this folder?' } },
      { channel: newSession.terminalData.channel, value: { requestId: 7, data: 'backgrounded · abc' } }
    ])
    expect(owner.eventNames()).toEqual([])
  })

  it('bricht ab, wenn das Fenster die Bestätigung verlässt', async () => {
    const { owner } = window()
    const { pty, spawn } = fakePty()
    const run = runInStartTerminal(platform, ['--bg'], 'C:\\projekt', size, owner, 1, spawn)
    closeStartTerminal(owner, 1)
    expect(pty.kill).toHaveBeenCalledOnce()
    await expect(run).resolves.toMatchObject({ exitCode: 1 })
  })

  it('bricht ab, wenn der Bereich des Fensters endet (Schließen, Absturz, Neuladen)', async () => {
    const { owner } = window()
    const { pty, spawn } = fakePty()
    const run = runInStartTerminal(platform, ['--bg'], 'C:\\projekt', size, owner, 1, spawn)
    endScopeOf(owner)
    expect(pty.kill).toHaveBeenCalledOnce()
    await expect(run).resolves.toMatchObject({ exitCode: 1 })
  })

  it('hebt nur das Ende der Ausgabe auf (A14)', async () => {
    const { owner } = window()
    const { spawn, emit } = fakePty()
    const run = runInStartTerminal(platform, ['--bg'], 'C:\\projekt', size, owner, 2, spawn)
    for (let i = 0; i < 40; i++) emit('data', 'x'.repeat(10_000))
    emit('data', 'backgrounded · abc')
    emit('exit', { exitCode: 0 })
    const { stdout } = await run
    expect(stdout.length).toBe(COLLECTED_LIMIT)
    expect(stdout.endsWith('backgrounded · abc')).toBe(true)
  })
})

describe('Start-Terminal: die App beendet den Prozess selbst', () => {
  it('beendet den Prozess, sobald `stop` auslöst, und liefert sein Ende', async () => {
    const { owner } = window()
    const { pty, spawn } = fakePty()
    const stop = new AbortController()
    const run = runInStartTerminal(platform, ['--dangerously-skip-permissions'], '/tmp', size, owner, 1, spawn, stop.signal)
    expect(pty.kill).not.toHaveBeenCalled()
    stop.abort()
    expect(pty.kill).toHaveBeenCalledOnce()
    expect(await run).toMatchObject({ exitCode: 1 })
    endScopeOf(owner)
  })
})
