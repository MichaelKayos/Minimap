import type { WebContents } from 'electron'
import { expect, it, vi } from 'vitest'
import { endScopeOf } from './ipc/window-scope'
import { attachTerminal, closeTerminal, hasTerminalWork, isAttached, type TerminalSpawner } from './terminals'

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
    }, { id: sessionId, attachId: 'abc', cwd: '' }, { cols: 80, rows: 24 }, {
      isDestroyed: () => true
    } as WebContents, spawnPty)

    const closed = closeTerminal(sessionId)
    const timedOut = expect(closed).rejects.toThrow('nicht vollständig trennen')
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
  }, { id: 'bereich-test', attachId: 'abc', cwd: '' }, { cols: 80, rows: 24 }, owner, spawnPty)
  expect(isAttached('bereich-test')).toBe(true)

  endScopeOf(owner)

  expect(isAttached('bereich-test')).toBe(false)
  expect(kill).toHaveBeenCalled()
})
