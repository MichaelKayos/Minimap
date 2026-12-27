/**
 * `events.on` mit `where`, `events.once` und die Typen der Ereignis-API (architecture/124): gleich für Fenster,
 * Erweiterungs-Host und die API v1 der Erweiterungen.
 */
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { createApi } from '@src/shared/contract/client'
import { contract } from '@src/shared/contract'
import type { CoreEventOf } from '@src/shared/contract/events'
import type { ExtEvent } from '@src/shared/contract/events/extension'
import type { EventsApi } from '@src/shared/contract/events/subscribe'
import type { ExtensionApi } from '@src/shared/extension-api/api'
import { createFakeTransport } from '@tests/support/fake-transport'

function connected() {
  const fake = createFakeTransport()
  const subscribed = vi.fn((_input: { names: string[]; where?: unknown }) => ({ refused: [] }))
  fake.answer(contract.events.subscribe, subscribed as never)
  return { fake, subscribed, api: createApi(fake.transport) }
}

const moved = (id: number, ticket: string, to: string) => ({
  name: 'ticket.moved',
  id: `b:${id}`,
  at: 1,
  payload: { environment: '/repo', ticket, from: 'build', to }
})

describe('events.on mit where', () => {
  it('gibt den Filter dem Kern mit und dem Handler nur Passendes', () => {
    const { fake, subscribed, api } = connected()
    const verify = vi.fn()
    const all = vi.fn()

    api.events.on('ticket.moved', verify, { where: { to: 'verify' } })
    api.events.on('ticket.moved', all)
    fake.emitChannel('ticket.moved', moved(1, 'a.md', 'build'))
    fake.emitChannel('ticket.moved', moved(2, 'b.md', 'verify'))

    expect(subscribed.mock.calls.map(([input]) => input)).toEqual([
      { names: ['ticket.moved'], where: { to: 'verify' } },
      { names: ['ticket.moved'] }
    ])
    expect(verify.mock.calls.map(([event]) => event.payload.ticket)).toEqual(['b.md'])
    expect(all).toHaveBeenCalledTimes(2)
  })

  it('derselbe Filter fragt den Kern einmal, gleich in welcher Folge der Felder', () => {
    const { subscribed, api } = connected()

    api.events.on('ticket.moved', vi.fn(), { where: { to: 'verify', environment: '/repo' } })
    api.events.on('ticket.moved', vi.fn(), { where: { environment: '/repo', to: 'verify' } })
    api.events.on('ticket.moved', vi.fn(), { where: { to: 'build' } })

    expect(subscribed).toHaveBeenCalledTimes(2)
  })

  it('quittiert auch, was der Filter auslässt: Der Kern zählt jedes, das hinausging', async () => {
    const fake = createFakeTransport()
    fake.answer(contract.events.subscribe, () => ({ refused: [] }))
    const acked = vi.fn()
    fake.answer(contract.events.ack, acked)
    const api = createApi(fake.transport)

    api.events.on('ticket.moved', vi.fn(), { where: { to: 'verify' } })
    fake.emitChannel('ticket.moved', moved(1, 'a.md', 'build'))

    await vi.waitFor(() => expect(acked).toHaveBeenCalledWith({ id: 'b:1' }))
  })
})

describe('events.once', () => {
  it('ruft den Handler einmal, beim ersten passenden Ereignis, und meldet sich ab', () => {
    const { fake, api } = connected()
    const handler = vi.fn()

    api.events.once('ticket.moved', handler, { where: { to: 'verify' } })
    fake.emitChannel('ticket.moved', moved(1, 'a.md', 'build'))
    fake.emitChannel('ticket.moved', moved(2, 'b.md', 'verify'))
    fake.emitChannel('ticket.moved', moved(3, 'c.md', 'verify'))

    expect(handler.mock.calls.map(([event]) => event.payload.ticket)).toEqual(['b.md'])
  })

  it('das Abmelden davor verhindert den Aufruf', () => {
    const { fake, api } = connected()
    const handler = vi.fn()

    const off = api.events.once('ticket.moved', handler)
    off()
    fake.emitChannel('ticket.moved', moved(1, 'a.md', 'build'))

    expect(handler).not.toHaveBeenCalled()
  })
})

describe('Typen der Ereignis-API', () => {
  it('Namen aus dem Katalog und ext.<id>.*, Nutzlast je Name, where nur mit Feldern der Nutzlast', () => {
    const events = {} as EventsApi
    expectTypeOf(events.on<'ticket.moved'>)
      .parameter(1)
      .toEqualTypeOf<(event: CoreEventOf<'ticket.moved'>) => void>()
    expectTypeOf(events.once<'session.ended'>)
      .parameter(1)
      .toEqualTypeOf<(event: CoreEventOf<'session.ended'>) => void>()
    const typed = () => {
      events.on('ticket.moved', ({ payload }) => expectTypeOf(payload.to).toExtend<string>(), {
        where: { environment: '/repo', ticket: { prefix: '.scratch/git/' }, to: 'verify' }
      })
      events.on('ext.zaehler.gezaehlt', (event) => expectTypeOf(event).toEqualTypeOf<ExtEvent>(), {
        where: { art: 'offen' }
      })
      // @ts-expect-error: kein Ereignis des Katalogs
      events.on('ticket.verschoben', () => {})
      // @ts-expect-error: `sessionId` ist kein Feld von ticket.moved
      events.on('ticket.moved', () => {}, { where: { sessionId: 's1' } })
      // @ts-expect-error: `busy` ist kein Status
      events.once('session.status-changed', () => {}, { where: { status: 'busy' } })
      // @ts-expect-error: ein Präfix nur für Kennungen, nicht für eine Auswahl
      events.on('session.status-changed', () => {}, { where: { status: { prefix: 'f' } } })
    }
    expect(typed).toBeTypeOf('function')
  })

  it('die API v1 der Erweiterungen hat dieselben on, once und since', () => {
    expectTypeOf<Pick<ExtensionApi['events'], 'on' | 'once' | 'since'>>().toEqualTypeOf<
      Pick<EventsApi, 'on' | 'once' | 'since'>
    >()
  })
})
