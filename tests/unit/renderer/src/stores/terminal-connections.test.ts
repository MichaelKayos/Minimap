import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useTerminalConnectionsStore } from '@src/renderer/src/stores/terminal-connections'
import { sid } from '@tests/fakes/session-id'
import { tid } from '@tests/fakes/terminal-id'

beforeEach(() => setActivePinia(createPinia()))

describe('Verbindungen aller Terminals (terminal/79)', () => {
  it('gibt jedem Terminal ohne Session eine eigene Verbindung', () => {
    const connections = useTerminalConnectionsStore()
    const shell = connections.connect()
    const start = connections.connect()

    expect(shell).not.toBe(start)
    expect(connections.terminalIdOf(shell)).toBeUndefined()
  })

  it('das Terminal einer Session hat deren aktuelle Verbindung; eine neue löst die alte ab', () => {
    const connections = useTerminalConnectionsStore()
    const sessionId = sid('s')
    const old = connections.connect(sessionId)
    const current = connections.connect(sessionId)

    expect(connections.sessions.current({ sessionId, connection: old })).toBe(false)
    expect(connections.sessions.current({ sessionId, connection: current })).toBe(true)
  })

  it('kennt die Kennung je Verbindung ab terminal.opened, bis das Terminal geht', () => {
    const connections = useTerminalConnectionsStore()
    const sessionId = sid('s')
    const connection = connections.connect(sessionId)
    const shell = connections.connect()

    connections.opened(connection, tid(3))
    connections.opened(shell, tid(4))
    expect(connections.terminalIdOf(connection)).toBe(tid(3))
    expect(connections.terminalIdOf(shell)).toBe(tid(4))

    connections.release(connection, sessionId)
    expect(connections.terminalIdOf(connection)).toBeUndefined()
    expect(connections.sessions.current({ sessionId, connection })).toBe(false)
    expect(connections.terminalIdOf(shell)).toBe(tid(4))
  })

  it('eine abgelöste Verbindung räumt die aktuelle der Session nicht ab', () => {
    const connections = useTerminalConnectionsStore()
    const sessionId = sid('s')
    const old = connections.connect(sessionId)
    const current = connections.connect(sessionId)

    connections.release(old, sessionId)
    expect(connections.sessions.current({ sessionId, connection: current })).toBe(true)
  })
})
