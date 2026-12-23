import { expect, it, vi } from 'vitest'
import { absolutePath, eventIdOf } from '@src/shared/brands'
import { events } from '@src/shared/contract/events/subscribe'
import { routeEvents } from '@src/main/ipc/routes/events'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createEventSink, liveEvents } from '@src/main/page/event-sink'
import { fakePage } from '@tests/fakes/connection'
import { memoryJournal } from '@tests/fakes/event-journal'
import { routeHarness } from '@tests/support/route-harness'

it('prüft bei Live-Abo und Nachlesen den aktuellen Ordner, auch beim Wechsel während des Lesens', async () => {
  const a = absolutePath('/projekt/a')
  const b = absolutePath('/projekt/b')
  let root = b
  const sender = fakePage(1)
  const scopes = createConnectionScopes(vi.fn())
  const live = liveEvents(scopes.scopeOf)
  const journal = memoryJournal()
  const sink = createEventSink({ boot: 'b1', now: () => 7, outlets: [journal, live] })
  const route = routeHarness((router) =>
    routeEvents(router, live, journal, { accepts: () => true, environmentOf: () => root })
  )
  const name = 'ext.team.meldung'
  const cursor = eventIdOf('b1', 1)
  await route.call(events.subscribe, { names: [name] }, sender)
  sink.publishOwn(name, {}, { version: 1, environment: null })
  sender.send.mockClear()
  sink.publishOwn(name, { environment: b }, { version: 1, environment: a })
  sink.publishOwn(name, {}, { version: 1, environment: b })
  sink.publishOwn(name, {}, { version: 1, environment: null })
  expect(sender.send).toHaveBeenCalledTimes(2)
  expect(await route.call(events.since, { cursor }, sender)).toMatchObject({ events: [{ id: 'b1:3' }, { id: 'b1:4' }] })
  root = a
  sender.send.mockClear()
  sink.publishOwn(name, {}, { version: 1, environment: b })
  sink.publishOwn(name, {}, { version: 1, environment: a })
  expect(sender.send).toHaveBeenCalledTimes(1)
  expect(await route.call(events.since, { cursor }, sender)).toMatchObject({
    events: [{ id: 'b1:2' }, { id: 'b1:4' }, { id: 'b1:6' }]
  })
  const pending = route.call(events.since, { cursor }, sender)
  root = b
  expect(await pending).toEqual({ reason: 'expired' })
  scopes.dispose()
})
