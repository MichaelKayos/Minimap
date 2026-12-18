/**
 * `session.*` ohne Zutun der Oberfläche (erweiterungen/20): Die eine Abfrage des Status beginnt mit dem ersten
 * Fenster einer Umgebung (`watchStatus`), nicht erst, wenn ein Fenster nach der Liste der Sessions fragt.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ListedAgent } from '@src/main/ports/claude-cli'
import { sessionsWithFakes, type EnvironmentPage } from '@tests/fakes/sessions'
import { recordingEvents } from '@tests/fakes/event-sink'

const page = {
  environment: { path: '/env', name: 'env' },
  page: { isClosed: () => false }
} as unknown as EnvironmentPage

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function setup(pages: () => EnvironmentPage[] = () => [page]) {
  const events = recordingEvents()
  const fakes = sessionsWithFakes(pages, undefined, { events })
  const lists: ListedAgent[][] = [
    [{ sessionId: 's1', status: 'busy' } as ListedAgent],
    [{ sessionId: 's1', status: 'waiting' } as ListedAgent],
    []
  ]
  let call = 0
  fakes.listAgents.mockImplementation(async () => lists[Math.min(call++, lists.length - 1)]! as never)
  return { ...fakes, events }
}

it('ohne watchStatus und ohne Frage eines Fensters fragt niemand claude agents', async () => {
  const { listAgents, sessions } = setup()
  await vi.advanceTimersByTimeAsync(10_000)
  expect(listAgents).not.toHaveBeenCalled()
  sessions.dispose()
})

it('watchStatus beginnt die Abfrage und meldet Status und Ende, ohne dass ein Fenster fragt', async () => {
  const { listAgents, sessions, events } = setup()

  sessions.watchStatus()
  await vi.advanceTimersByTimeAsync(0)
  expect(listAgents).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(2_000)
  await vi.advanceTimersByTimeAsync(2_000)
  sessions.dispose()

  expect(events.events.map(({ name, payload }) => [name, payload])).toEqual([
    ['session.status-changed', { sessionId: 's1', status: 'needs-you' }],
    ['session.ended', { sessionId: 's1' }]
  ])
})

it('es bleibt eine Abfrage: watchStatus zweimal und eine Frage eines Fensters teilen sie', async () => {
  const { listAgents, sessions } = setup()

  sessions.watchStatus()
  sessions.watchStatus()
  await vi.advanceTimersByTimeAsync(0)
  await sessions.environmentSessions('/env' as never)
  await vi.advanceTimersByTimeAsync(2_000)
  sessions.dispose()

  // Ein Lauf beim Start, einer nach dem Takt; das Lesen der Liste fragt claude agents nicht noch einmal.
  expect(listAgents).toHaveBeenCalledTimes(2)
})

it('ohne offenes Fenster ruht die Abfrage auch nach watchStatus', async () => {
  const { listAgents, sessions, events } = setup(() => [])
  sessions.watchStatus()
  await vi.advanceTimersByTimeAsync(4_000)
  sessions.dispose()
  expect(listAgents).not.toHaveBeenCalled()
  expect(events.events).toEqual([])
})
