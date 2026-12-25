import { createPinia, setActivePinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { useSessionPanesStore } from '@src/renderer/src/stores/session-panes'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useTerminalConnectionsStore } from '@src/renderer/src/stores/terminal-connections'
import { RECONNECT_AGAIN_AFTER_MS } from '@src/renderer/src/sessions/reconnect'
import { terminalConnections } from '@src/renderer/src/terminal/terminal-connections'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../../builders'
import { fakeApi } from '../../../api-module'
import { tid } from '@tests/fakes/terminal-id'

it('eine verspätete Fensterauswahl oder Verbindungsmeldung öffnet die Session vor /clear nicht wieder', async () => {
  const api = fakeApi()
  api.terminal.showElsewhere.mockResolvedValue(false)
  setActivePinia(createPinia())
  const terminals = useTerminalsStore()
  const sessionPanes = useSessionPanesStore()
  terminals.follow()
  terminals.syncWithSessions([session({ id: 'vorher', location: 'background' })])
  await sessionPanes.open(sid('vorher'))
  terminals.syncWithSessions([session({ id: 'danach', location: 'background', replaces: [sid('vorher')] })])

  api.emitFor('terminal.exit', 'vorher', {
    terminalId: tid(1),
    kind: 'attach',
    sessionId: sid('vorher'),
    exit: { kind: 'host-lost' }
  })
  api.emit('terminal.show', sid('vorher'))

  expect(useViewStore().activeTerminal).toBe('danach')
  expect(terminals.openIds).toEqual(['danach'])
  expect(terminals.attempts.has(sid('vorher'))).toBe(false)
})

it('nach erneutem Verbinden zählt nur das erste Ende der aktuellen Verbindung', async () => {
  vi.useFakeTimers()
  try {
    const api = fakeApi()
    api.terminal.showElsewhere.mockResolvedValue(false)
    setActivePinia(createPinia())
    const terminals = useTerminalsStore()
    const sessionPanes = useSessionPanesStore()
    terminals.follow()
    const sessionId = sid('s')
    await sessionPanes.open(sessionId)
    const old = useTerminalConnectionsStore().connect(sessionId)
    const current = useTerminalConnectionsStore().connect(sessionId)
    const lost = (connection: string) =>
      api.emitFor('terminal.exit', sessionId, {
        terminalId: tid(1),
        kind: 'attach',
        sessionId,
        connection,
        exit: { kind: 'host-lost' }
      })

    lost(old)
    expect(terminals.attempts.has(sessionId)).toBe(false)
    lost(current)
    expect(terminals.attempts.get(sessionId)).toBe(1)
    vi.advanceTimersByTime(RECONNECT_AGAIN_AFTER_MS)
    lost(current)
    expect(terminals.attempts.get(sessionId)).toBe(1)
  } finally {
    vi.useRealTimers()
  }
})

it('die erste Verbindung einer neu geladenen Seite kennt keine Ereignisse der alten', () => {
  const sessionId = sid('s')
  const old = terminalConnections().open(sessionId)
  const current = terminalConnections()
  const connection = current.open(sessionId)

  expect(current.current({ sessionId, connection: old })).toBe(false)
  expect(current.current({ sessionId, connection })).toBe(true)
})
