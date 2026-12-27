import '../terminal/terminal-pane.testutil'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import EnvironmentTerminals from '@src/renderer/src/components/frame/EnvironmentTerminals.vue'
import { useNoticesStore } from '@src/renderer/src/stores/notices'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import type { SessionId } from '@src/shared/brands'
import { sids } from '@tests/fakes/session-id'
import { mountWithApp } from '@tests/unit/mount'
import { openTerminal, terminalEnd } from '@tests/fakes/terminal-id'

// Aus der E2E „Nach einem Absturz des Helfers hängt jede Kachel von selbst wieder an, mit einem Hinweis“
// (Job 03), die nur unter Windows lief (testing/64): Nur dort halten die Terminals einen eigenen Helfer.
// Die Kennung `win32` steht im Test, nicht im System, auf dem er läuft; unter ihr hängen höchstens
// zwei Terminals zugleich an.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
})
afterEach(() => {
  vi.useRealTimers()
})

const tiles = sids('a', 'b', 'c')

/**
 * Jede Kachel zeigt ihr Terminal: Auf jedes neue Anhängen meldet der Kern die Kennung (`terminal.opened`,
 * eine eigene PTY je Verbindung), dann antwortet attach mit Ausgabe. `answered` hält je Verbindung ihre PTY.
 */
async function untilAllAttached(api: ReturnType<typeof mountWithApp>['api'], answered: Map<string, number>) {
  for (let round = 0; round < 5; round++) {
    await vi.advanceTimersByTimeAsync(200)
    for (const [request] of api.terminal.attach.mock.calls) {
      const connection = request.connection!
      if (answered.has(connection)) continue
      answered.set(connection, answered.size + 1)
      const terminalId = openTerminal(api, connection, answered.size)
      api.emitFor('terminal.data', terminalId, { terminalId, connection, phase: 'live', data: 'Bereit.\r\n' })
    }
  }
  await vi.advanceTimersByTimeAsync(1_000)
}

const connectionsOf = (api: ReturnType<typeof mountWithApp>['api'], sessionId: SessionId) =>
  api.terminal.attach.mock.calls.filter(([request]) => request.sessionId === sessionId).map(([r]) => r.connection)

it('nach einem Absturz des Helfers hängt jede Kachel von selbst neu an, mit einem einzigen Hinweis', async () => {
  const { wrapper, api } = mountWithApp(EnvironmentTerminals, {
    props: { tileSlots: new Map(), shellSlots: new Map(), paneStages: new Map(), sidebarStage: undefined },
    api: {
      host: { id: 'win32' },
      terminal: { attach: () => Promise.resolve({ ok: true, attached: true }) }
    },
    attach: true
  })
  try {
    const store = useTerminalsStore()
    const notices = useNoticesStore()
    store.follow()
    for (const id of tiles) store.add(id)
    const answered = new Map<string, number>()
    await untilAllAttached(api, answered)
    expect(api.terminal.attach).toHaveBeenCalledTimes(3)
    const before = tiles.map((id) => connectionsOf(api, id)[0]!)
    expect(notices.notice).toBeUndefined()

    for (const [index, sessionId] of tiles.entries()) {
      const end = terminalEnd(
        'attach',
        { sessionId, connection: before[index]! },
        { kind: 'host-lost' },
        answered.get(before[index]!)
      )
      api.emitFor('terminal.exit', end.terminalId, end)
    }
    await flushPromises()
    expect(notices.notice?.text).toContain('Verbindung zu den Terminals war kurz weg')
    const notice = notices.notice

    await untilAllAttached(api, answered)
    for (const [index, sessionId] of tiles.entries()) {
      const connections = connectionsOf(api, sessionId)
      expect(connections, sessionId).toHaveLength(2)
      expect(connections[1], sessionId).not.toBe(before[index])
    }
    // Das neue attach bekam nichts geschickt, auch keine Antworten aus der alten Verbindung.
    expect(api.terminal.write).not.toHaveBeenCalled()
    // Der Hinweis kam einmal, nicht je Terminal.
    expect(notices.notice).toBe(notice)
    expect(wrapper.findAll('.terminal-host')).toHaveLength(3)
    expect(wrapper.findAll('.terminal-host.waiting')).toHaveLength(0)
  } finally {
    wrapper.unmount()
  }
})
