// Ein Terminal im Fenster folgen (terminal/77): Erst `terminal.opened` für die eigene Verbindung nennt die Kennung,
// dann kommen Ausgabe und Ende unter ihr. Eine neue Verbindung desselben Terminals hört wieder von vorn.
import { describe, expect, it, vi } from 'vitest'
import { createFakeApi } from '@tests/unit/fake-api'
import { tid } from '@tests/fakes/terminal-id'
import { followTerminal } from '@src/renderer/src/terminal/terminal-follow'

const connection = '0b4f3c2e-8d5e-4c77-9a7e-2f4f0e6b1a10'
const live = { phase: 'live', data: 'a' } as const
const exit = { kind: 'exited', code: 0, beforeOutput: false, killed: false } as const

function follow() {
  const api = createFakeApi()
  const data = vi.fn()
  const ended = vi.fn()
  const opened = vi.fn()
  // Der Mock kennt nur eine Form der Anmeldung; die Hülle der Fake-API nimmt beide.
  const calls = api.terminal as unknown as Parameters<typeof followTerminal>[0]
  const stop = followTerminal(calls, connection, { opened, data, exit: ended })
  return { api, data, ended, opened, stop }
}

describe('followTerminal', () => {
  it('hört erst nach `opened` auf Ausgabe und Ende unter der Kennung', () => {
    const { api, data, ended, opened } = follow()
    api.emitFor('terminal.data', tid(3), { terminalId: tid(3), ...live })
    expect(data).not.toHaveBeenCalled()
    api.emitFor('terminal.opened', connection, { connection, terminalId: tid(3), kind: 'shell' })
    expect(opened).toHaveBeenCalledWith(expect.objectContaining({ terminalId: tid(3), kind: 'shell' }))
    api.emitFor('terminal.data', tid(3), { terminalId: tid(3), connection, ...live })
    api.emitFor('terminal.exit', tid(3), { terminalId: tid(3), kind: 'shell', connection, exit })
    expect(data).toHaveBeenCalledWith(expect.objectContaining({ data: 'a' }))
    expect(ended).toHaveBeenCalledWith(expect.objectContaining({ exit }))
  })

  it('meldet beim Ende alle Anmeldungen ab', () => {
    const { api, data, stop } = follow()
    api.emitFor('terminal.opened', connection, { connection, terminalId: tid(3), kind: 'attach' })
    stop()
    api.emitFor('terminal.data', tid(3), { terminalId: tid(3), connection, ...live })
    expect(data).not.toHaveBeenCalled()
    expect(api.listeners('terminal.opened')).toBe(0)
    expect(api.listeners('terminal.data')).toBe(0)
  })
})
