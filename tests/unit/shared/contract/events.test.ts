/** Der Ereigniskatalog im Vertrag und `events.on` im Client (erweiterungen/14). */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { eventIdOf } from '@src/shared/brands'
import { createApi } from '@src/shared/contract/client'
import { contract, contractEntries } from '@src/shared/contract'
import { CLIENT_KINDS } from '@src/shared/contract/define'
import { coreEventNames, coreEvents } from '@src/shared/contract/events'
import { createFakeTransport } from '@tests/support/fake-transport'

describe('Katalog im Vertrag', () => {
  it('jedes Ereignis des Katalogs ist ein Eintrag des Vertrags, Kanal gleich Name, für jede Art von Verbindung', () => {
    expect(coreEventNames).toEqual([...new Set(coreEventNames)])
    for (const entry of coreEvents) {
      expect(contractEntries).toContain(entry)
      expect(entry.channel).toBe(entry.name)
      expect(entry.clients).toEqual(CLIENT_KINDS)
    }
  })

  it('ein Ereignis ohne Angabe bleibt bei Fenstern', () => {
    expect(contract.settings.changed.clients).toEqual(['window'])
  })

  it('events.subscribe nimmt nur Namen des Katalogs und jede Art von Verbindung', () => {
    expect(contract.events.subscribe.clients).toEqual(CLIENT_KINDS)
    expect(contract.events.subscribe.reads).toBe(true)
  })

  it('events.since (erweiterungen/15) liest für jede Art von Verbindung, mit einem Cursor als Eingabe', () => {
    expect(contract.events.since.clients).toEqual(CLIENT_KINDS)
    expect(contract.events.since.reads).toBe(true)
    expect(v.is(contract.events.since.input, { cursor: 'l5f0a1:3' })).toBe(true)
    expect(v.is(contract.events.since.input, { cursor: 'kein cursor' })).toBe(false)
  })
})

describe('Quittung (erweiterungen/15)', () => {
  it('quittiert, was ankommt, einmal je Runde mit der letzten id, nachdem die Handler es hatten', async () => {
    const fake = createFakeTransport()
    fake.answer(contract.events.subscribe, () => ({ refused: [] }))
    const order: string[] = []
    fake.answer(contract.events.ack, ({ id }) => void order.push(`ack ${id}`))
    const api = createApi(fake.transport)
    api.events.on('session.ended', (event) => order.push(`handler ${event.id}`))

    fake.emitChannel('session.ended', {
      name: 'session.ended',
      id: 'b:1',
      at: 1,
      payload: { sessionId: 's1', kind: 'cli' }
    })
    fake.emitChannel('session.ended', {
      name: 'session.ended',
      id: 'b:2',
      at: 1,
      payload: { sessionId: 's2', kind: 'cli' }
    })
    await Promise.resolve()

    expect(order).toEqual(['handler b:1', 'handler b:2', 'ack b:2'])
  })

  it('quittiert auch, wenn kein Handler mehr angemeldet ist: Der Kern schickt bis zum Ende der Verbindung', async () => {
    const fake = createFakeTransport()
    fake.answer(contract.events.subscribe, () => ({ refused: [] }))
    const ack = vi.fn()
    fake.answer(contract.events.ack, ack)
    const api = createApi(fake.transport)
    api.events.on('session.ended', vi.fn())()

    fake.emitChannel('session.ended', {
      name: 'session.ended',
      id: 'b:3',
      at: 1,
      payload: { sessionId: 's1', kind: 'cli' }
    })
    await Promise.resolve()

    expect(ack).toHaveBeenCalledWith({ id: 'b:3' })
  })
})

describe('events.since', () => {
  it('fragt den Kern mit dem Cursor und gibt seine Antwort zurück, auch expired', async () => {
    const fake = createFakeTransport()
    const since = vi.fn((input: { cursor: string }) =>
      input.cursor === 'b:1'
        ? {
            events: [{ name: 'session.ended', id: 'b:2', at: 1, payload: { sessionId: 's1', kind: 'cli' } }],
            more: false
          }
        : { reason: 'expired' as const }
    )
    fake.answer(contract.events.since, since as never)
    const api = createApi(fake.transport)

    expect(await api.events.since(eventIdOf('b', 1))).toEqual({
      events: [{ name: 'session.ended', id: 'b:2', at: 1, payload: { sessionId: 's1', kind: 'cli' } }],
      more: false
    })
    expect(await api.events.since(eventIdOf('b', 7))).toEqual({ reason: 'expired' })
  })
})

describe('events.on', () => {
  function connected() {
    const fake = createFakeTransport()
    const subscribed = vi.fn((_input: { names: string[] }) => ({ refused: [] }))
    fake.answer(contract.events.subscribe, subscribed as never)
    return { fake, subscribed, api: createApi(fake.transport) }
  }
  const ended = { name: 'session.ended', id: 'b:1', at: 1, payload: { sessionId: 's1', kind: 'cli' } }

  it('meldet einen Namen dem Kern einmal, beim ersten Abo, und verteilt an jede Anmeldung', () => {
    const { fake, subscribed, api } = connected()
    const first = vi.fn()
    const second = vi.fn()

    api.events.on('session.ended', first)
    api.events.on('session.ended', second)
    fake.emitChannel('session.ended', ended)

    expect(subscribed).toHaveBeenCalledTimes(1)
    expect(subscribed).toHaveBeenCalledWith({ names: ['session.ended'] })
    expect(first).toHaveBeenCalledWith(ended)
    expect(second).toHaveBeenCalledWith(ended)
  })

  it('nennt der Kern einen Namen als abgelehnt (architecture/123), fragt die nächste Anmeldung neu', async () => {
    const fake = createFakeTransport()
    const subscribe = vi.fn((input: { names: string[] }) => ({
      refused: input.names.map((name) => ({ name, reason: 'not-running' as const }))
    }))
    fake.answer(contract.events.subscribe, subscribe as never)
    const api = createApi(fake.transport)

    api.events.on('session.ended', vi.fn())
    await vi.waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 0))
    api.events.on('session.ended', vi.fn())

    expect(subscribe).toHaveBeenCalledTimes(2)
  })

  it('events.subscribe ist eine Anfrage: Die Antwort nennt, was nicht abonniert ist, mit Grund', () => {
    expect(contract.events.subscribe.kind).toBe('request')
    expect(v.is(contract.events.subscribe.output, { refused: [] })).toBe(true)
    expect(
      v.is(contract.events.subscribe.output, { refused: [{ name: 'session.ended', reason: 'not-running' }] })
    ).toBe(true)
    expect(v.is(contract.events.subscribe.output, { refused: [{ name: 'session.ended', reason: 'other' }] })).toBe(
      false
    )
  })

  it('nach dem Abmelden bekommt der Handler nichts mehr, andere Namen nie', () => {
    const { fake, api } = connected()
    const handler = vi.fn()
    const off = api.events.on('session.ended', handler)
    api.events.on('ticket.moved', vi.fn())

    off()
    fake.emitChannel('session.ended', ended)

    expect(handler).not.toHaveBeenCalled()
  })

  it('ein Ereignis, dessen Hülle nicht passt, weist der Fake-Transport ab', () => {
    const { fake, api } = connected()
    api.events.on('session.ended', vi.fn())

    expect(() =>
      fake.emitChannel('session.ended', { ...ended, payload: { sessionId: 's1', text: 'x' }, id: 'kaputt' })
    ).toThrow()
  })
})

describe('Ereignisse des Zugriffs (agenten-zugriff/07)', () => {
  const requested = coreEvents.find((entry) => entry.name === 'access.requested')!
  const base = { environment: '/u/projekt', level: 'see' }

  it('der Halter ist genau ein Agent oder genau ein Client', () => {
    expect(v.is(requested.payload, { ...base, holder: { kind: 'agent', agentId: 'mini-brain' } })).toBe(true)
    expect(v.is(requested.payload, { ...base, holder: { kind: 'client', clientId: 'c-1' } })).toBe(true)
    expect(v.is(requested.payload, { ...base, holder: { kind: 'client' } })).toBe(false)
    expect(v.is(requested.payload, { ...base, holder: { kind: 'agent', clientId: 'c-1' } })).toBe(false)
    expect(v.is(requested.payload, { ...base, holder: 'client', client: 'c-1' })).toBe(false)
  })
})
