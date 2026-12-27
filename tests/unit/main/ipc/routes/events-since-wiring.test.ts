/**
 * `routeAll` schließt `events_since` an das Journal an (architecture/126), mit demselben Katalog zur Laufzeit wie
 * `events.since`: Ein Ereignis einer abgeschalteten Kern-Erweiterung kommt nicht heraus.
 */
import { describe, expect, it } from 'vitest'
import { eventIdOf } from '@src/shared/brands'
import type { CoreEvent } from '@src/shared/contract/events'
import { memoryJournal } from '@tests/fakes/event-journal'
import { allRoutes } from './all-routes'

type Reader = (cursor: string | undefined, keep: (event: CoreEvent) => boolean) => Promise<unknown>

describe('events_since im Zusammenbau der Routen (architecture/126)', () => {
  it('liest über den Katalog zur Laufzeit: nichts der abgeschalteten Erweiterung canvas', async () => {
    const at = Date.UTC(2026, 11, 20, 10)
    const journal = memoryJournal()
    const events: CoreEvent[] = [
      { name: 'environment.opened', id: eventIdOf('b1', 1), at, payload: { environment: '/projects/demo' } },
      {
        name: 'canvas.saved',
        id: eventIdOf('b1', 2),
        at,
        payload: { environment: '/projects/demo', canvas: 'a.canvas' }
      },
      { name: 'environment.closed', id: eventIdOf('b1', 3), at, payload: { environment: '/projects/demo' } }
    ]
    for (const event of events) journal.deliver(event)
    let reader: Reader | undefined
    allRoutes({
      eventJournal: journal,
      extensionToolAnswers: { connectEvents: (read: Reader) => (reader = read) },
      settings: { get: (key: string) => (key === 'pluginSwitches' ? { canvas: 'off' } : []), onSet: () => () => {} }
    })

    expect(reader).toBeDefined()
    const read = (await reader!(undefined, () => true)) as { events: CoreEvent[] }
    expect(read.events.map(({ name }) => name)).toEqual(['environment.opened', 'environment.closed'])
    const kept = (await reader!(undefined, ({ name }) => name === 'environment.closed')) as { events: CoreEvent[] }
    expect(kept.events.map(({ id }) => id)).toEqual(['b1:3'])
  })
})
