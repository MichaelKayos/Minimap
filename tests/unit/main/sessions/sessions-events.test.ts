/**
 * `session.*` ohne Zutun der Oberfläche (erweiterungen/20): Die eine Abfrage des Status beginnt mit dem ersten
 * Fenster einer Umgebung (`watchStatus`), nicht erst, wenn ein Fenster nach der Liste der Sessions fragt.
 */
import { resolve } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ListedAgent } from '@src/main/ports/claude-cli'
import { sessionsWithFakes, type EnvironmentPage } from '@tests/fakes/sessions'
import { recordingEvents } from '@tests/fakes/event-sink'
import { sid } from '@tests/fakes/session-id'

const page = {
  environment: { path: resolve('/env'), name: 'env' },
  page: { isClosed: () => false }
} as unknown as EnvironmentPage

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function setup(pages: () => EnvironmentPage[] = () => [page]) {
  const events = recordingEvents()
  const fakes = sessionsWithFakes(pages, undefined, { events })
  const lists: ListedAgent[][] = [
    [{ sessionId: 's1', status: 'busy' } as ListedAgent],
    [{ sessionId: 's1', status: 'waiting', cwd: resolve('/env/sub') } as ListedAgent],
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

it('watchStatus beginnt die Abfrage und meldet Status und Ende mit der offenen Umgebung, ohne dass ein Fenster fragt', async () => {
  const { listAgents, sessions, events } = setup()

  sessions.watchStatus()
  await vi.advanceTimersByTimeAsync(0)
  expect(listAgents).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(2_000)
  await vi.advanceTimersByTimeAsync(2_000)
  sessions.dispose()

  expect(events.events.map(({ name, payload }) => [name, payload])).toEqual([
    [
      'session.status-changed',
      { sessionId: 's1', status: 'needs-you', kind: 'cli', provider: 'claude', environment: resolve('/env') }
    ],
    ['session.ended', { sessionId: 's1', kind: 'cli', provider: 'claude' }]
  ])
})

it('es bleibt eine Abfrage: watchStatus zweimal und eine Frage eines Fensters teilen sie', async () => {
  const { listAgents, sessions } = setup()

  sessions.watchStatus()
  sessions.watchStatus()
  await vi.advanceTimersByTimeAsync(0)
  await sessions.environmentSessions(resolve('/env') as never)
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

it('eine native Kennung, die claude agents auch listet, meldet die CLI-Seite nicht; die einer Erweiterung schon (Q11)', async () => {
  const events = recordingEvents()
  const native = sid('11111111-1111-4111-8111-111111111111')
  const extension = sid('22222222-2222-4222-8222-222222222222')
  const fakes = sessionsWithFakes(() => [page], undefined, {
    events,
    nativeClaudeIds: () => [native],
    pluginSessions: async () => new Set([extension])
  })
  const lists: ListedAgent[][] = [
    [],
    [{ sessionId: native, status: 'busy' } as ListedAgent, { sessionId: extension, status: 'busy' } as ListedAgent],
    []
  ]
  let call = 0
  fakes.listAgents.mockImplementation(async () => lists[Math.min(call++, lists.length - 1)]! as never)

  fakes.sessions.watchStatus()
  await vi.advanceTimersByTimeAsync(0)
  await vi.advanceTimersByTimeAsync(2_000)
  await vi.advanceTimersByTimeAsync(2_000)
  fakes.sessions.dispose()

  expect(events.events.map(({ name, payload }) => [name, payload])).toEqual([
    ['session.status-changed', { sessionId: extension, status: 'running', kind: 'cli', provider: 'claude' }],
    ['session.ended', { sessionId: extension, kind: 'cli', provider: 'claude' }]
  ])
})

it('meldet die neu gelesene Liste auch dem Autopiloten ohne Fenster', async () => {
  const root = page.environment.path
  const { sessions } = sessionsWithFakes(() => [], undefined, { headlessRoot: root })
  const seen = vi.fn()
  const subscription = sessions.onListed(seen)
  try {
    sessions.watchStatus()
    await sessions.pushNow()
    expect(seen).toHaveBeenCalledWith(root)
  } finally {
    subscription.dispose()
    sessions.dispose()
  }
})
