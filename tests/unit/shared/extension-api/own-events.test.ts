/**
 * Eigene Ereignisse in der API v1 (erweiterungen/16, Q30, Q32): `events.publish` schickt nur Ereignisse unter
 * `ext.<eigene id>.*` an den Kern; `events.on` und `events.since` geben Ereignisse anderer Erweiterungen nur, wenn
 * sie in `uses` stehen (Q22). Die Gurte greifen hier zuerst; der Kern prüft Absender und Schema noch einmal
 * (`tests/unit/main/ipc/plugins/extension-events.test.ts`).
 */
import { describe, expect, it, vi } from 'vitest'
import { eventIdOf } from '@src/shared/brands'
import type { CoreEvent } from '@src/shared/contract/events'
import { createExtensionApi, type ExtensionApiClient, type Repeat } from '@src/shared/extension-api/client'
import { sid } from '@tests/fakes/session-id'

/** Ein Takt, der nie schlägt: `poll` gebraucht hier niemand. */
const repeat: Repeat = () => () => {}

/** Ein Client mit den Teilen, die Ereignisse brauchen; jeder Aufruf ist ein `vi.fn`. */
function fakeClient(pages: Array<{ events: CoreEvent[]; more: boolean }> = []) {
  const unsubscribe = vi.fn()
  const events = {
    on: vi.fn((_name: string, _handler: (event: unknown) => void) => () => unsubscribe()),
    since: vi.fn(async () => pages.shift() ?? { events: [], more: false })
  }
  const extensionEvents = { publish: vi.fn(async () => ({ id: eventIdOf('b', 9) })) }
  const extensionApi = { log: vi.fn() }
  const client = { extensionApi, events, extensionEvents } as unknown as ExtensionApiClient
  return { client, events, extensionEvents, extensionApi, unsubscribe }
}

const own = (n: number, owner = 'zaehler'): CoreEvent => ({
  name: `ext.${owner}.gezaehlt`,
  id: eventIdOf('b', n),
  at: 1,
  payload: { art: 'offen' }
})
const core = (n: number): CoreEvent => ({
  name: 'session.ended',
  id: eventIdOf('b', n),
  at: 1,
  payload: { sessionId: sid('s'), kind: 'cli' }
})

describe('events.publish: nur eigene Ereignisse (erweiterungen/16, Q32)', () => {
  it('ein Ereignis unter ext.<eigene id>.* geht mit der Kennung an den Kern; die Antwort ist seine id', async () => {
    const { client, extensionEvents } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'zaehler' }, repeat)

    expect(await api.events.publish('ext.zaehler.gezaehlt', { art: 'offen' })).toEqual({ id: 'b:9' })
    expect(extensionEvents.publish).toHaveBeenCalledWith({
      extension: 'zaehler',
      name: 'ext.zaehler.gezaehlt',
      payload: { art: 'offen' }
    })
  })

  it.each([
    ['ein Ereignis des Kerns', 'ticket.moved'],
    ['ein Ereignis einer fremden Kennung', 'ext.andere.gezaehlt'],
    ['ein Name, der kein Ereignis ist', 'ext.zaehler']
  ])('%s ist verweigert und geht nicht hinaus', async (_case, name) => {
    const { client, extensionEvents } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'zaehler' }, repeat)

    expect(await api.events.publish(name, {})).toEqual({ reason: 'not-own' })
    expect(extensionEvents.publish).not.toHaveBeenCalled()
  })
})

describe('events.on für ext.<id>.*: nur eigene und aus uses (Q22)', () => {
  it('abonniert eigene Ereignisse und die einer Erweiterung aus uses; beides endet mit dispose', () => {
    const { client, events, unsubscribe } = fakeClient()
    const { api, dispose } = createExtensionApi(client, { id: 'zweite', uses: ['zaehler'] }, repeat)

    api.events.on('ext.zweite.fertig', vi.fn())
    api.events.on('ext.zaehler.gezaehlt', vi.fn())

    expect(events.on.mock.calls.map(([name]) => name)).toEqual(['ext.zweite.fertig', 'ext.zaehler.gezaehlt'])
    dispose()
    expect(unsubscribe).toHaveBeenCalledTimes(2)
  })

  it('ohne uses abonniert sie nichts, sagt es im Protokoll und gibt ein Abmelden, das nichts tut', () => {
    const { client, events, extensionApi } = fakeClient()
    const { api } = createExtensionApi(client, { id: 'dritte' }, repeat)
    const handler = vi.fn()

    const off = api.events.on('ext.zaehler.gezaehlt', handler)

    expect(events.on).not.toHaveBeenCalled()
    expect(extensionApi.log).toHaveBeenCalledWith({
      extension: 'dritte',
      level: 'warn',
      text: 'events.on ext.zaehler.gezaehlt: zaehler steht nicht in uses'
    })
    expect(() => off()).not.toThrow()
  })
})

describe('events.since: Ereignisse anderer Erweiterungen nur aus uses', () => {
  it('lässt Ereignisse aus, die die Erweiterung nicht abonnieren darf; die des Kerns und eigene bleiben', async () => {
    const { client } = fakeClient([{ events: [core(2), own(3), own(4, 'fremd'), own(5, 'dritte')], more: false }])
    const { api } = createExtensionApi(client, { id: 'dritte' }, repeat)

    expect(await api.events.since(eventIdOf('b', 1))).toEqual({ events: [core(2), own(5, 'dritte')], more: false })
  })

  it('besteht eine ganze Seite aus ausgelassenen, liest es weiter, damit ein Leser nicht vor dem Ende aufhört', async () => {
    const { client, events } = fakeClient([
      { events: [own(2), own(3)], more: true },
      { events: [core(4)], more: false }
    ])
    const { api } = createExtensionApi(client, { id: 'dritte' }, repeat)

    expect(await api.events.since(eventIdOf('b', 1))).toEqual({ events: [core(4)], more: false })
    expect(events.since.mock.calls).toEqual([['b:1'], ['b:3']])
  })

  it('expired kommt durch', async () => {
    const { client, events } = fakeClient()
    events.since.mockResolvedValueOnce({ reason: 'expired' } as never)
    const { api } = createExtensionApi(client, { id: 'dritte' }, repeat)

    expect(await api.events.since(eventIdOf('b', 1))).toEqual({ reason: 'expired' })
  })
})
