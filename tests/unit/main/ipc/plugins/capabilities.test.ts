/**
 * Fähigkeiten im Hauptprozess (erweiterungen/26, Kriterien 5 und 6): Eine Probe-Erweiterung bietet
 * `message-delivery` an; der Kern fragt nur `get`. Mit ihr kommt die Nachricht an, ohne sie gibt es keinen Anbieter;
 * abgeschaltet fällt sie ohne Neustart heraus. Vor dem ersten Aufruf läuft ihr `provides` nicht (erweiterungen/19).
 * Bei zwei Anbietern gilt der erste der Liste. Dazu die Fälle, die vorher `agentDelivery` in `probe.test.ts` prüften.
 */
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { ImplOf } from '@src/shared/capabilities'
import { request } from '@src/shared/contract/define'
import { definePlugin } from '@src/shared/plugins/define'
import { createCapabilities } from '@src/main/ipc/plugins/capabilities'
import { defineMainPlugin } from '@src/main/ipc/plugins/define'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createSettings } from '@src/main/settings'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { startSwitched } from '@tests/support/switched-plugins'

const ping = (id: string) => request(`${id}.ping`, { in: v.undefined(), out: v.string() })
const base = { messages: { de: {}, en: {} }, settings: {}, menuCommands: {}, pages: {} }
const log = { error: vi.fn() }
const message = { environment: absolutePath('/p'), text: 'Hallo', target: 'human:local' }

/** Eine Probe, die `message-delivery` anbietet; `provided` zählt, wie oft sie startet. */
function deliveryProbe(id: string) {
  const plugin = definePlugin({
    id,
    contract: { probe: { ping: ping(id) } },
    capabilities: ['message-delivery'],
    ...base
  })
  const provided = vi.fn()
  const deliver = vi.fn<ImplOf<'message-delivery', 'main'>['deliver']>(async ({ text }) => ({
    value: { threadId: `${id}:${text}` }
  }))
  const main = defineMainPlugin(plugin, {
    provides: () => void provided(),
    routes: (router) => ({ probe: router.area(plugin.contract.probe, { ping: () => id }) }),
    capabilities: { 'message-delivery': () => ({ deliver }) }
  })
  return { main, provided, deliver }
}

function compose(list: Parameters<typeof startSwitched>[0]) {
  const capabilities = createCapabilities(() => list.map(({ plugin }) => plugin.id))
  let running: ReturnType<typeof startSwitched> = new Map()
  routeHarness<Page>((router) => {
    running = startSwitched(list, router, {}, log, { capabilities })
  })
  return { capabilities, running }
}

describe('Fähigkeiten im Hauptprozess (erweiterungen/26)', () => {
  it('mit Anbieter kommt die Nachricht an; vor dem ersten Aufruf läuft provides nicht', async () => {
    const probe = deliveryProbe('bote')
    const { capabilities } = compose([probe.main])
    expect(probe.provided).not.toHaveBeenCalled()
    expect(await capabilities.get('message-delivery')?.deliver(message)).toEqual({ value: { threadId: 'bote:Hallo' } })
    expect(probe.provided).toHaveBeenCalledTimes(1)
    expect(probe.deliver).toHaveBeenCalledWith(message)
  })

  it('ohne Anbieter gibt es keinen: get ist undefined', () => {
    const { capabilities } = compose([])
    expect(capabilities.get('message-delivery')).toBeUndefined()
    expect(capabilities.all('message-delivery')).toEqual([])
  })

  it('abgeschaltet fällt der Anbieter ohne Neustart heraus', () => {
    const probe = deliveryProbe('bote')
    const { capabilities, running } = compose([probe.main])
    running.get('bote')?.dispose()
    expect(capabilities.get('message-delivery')).toBeUndefined()
  })

  it('zwei Anbieter: der erste der Liste gilt, nach seinem Abschalten der zweite, wieder an wieder der erste', async () => {
    const first = deliveryProbe('erste')
    const second = deliveryProbe('zweite')
    const { capabilities, running } = compose([first.main, second.main])
    expect(await capabilities.get('message-delivery')?.deliver(message)).toEqual({ value: { threadId: 'erste:Hallo' } })
    running.get('erste')?.dispose()
    expect(await capabilities.get('message-delivery')?.deliver(message)).toEqual({
      value: { threadId: 'zweite:Hallo' }
    })
    expect(second.deliver).toHaveBeenCalledTimes(1)
  })

  it('wirft der Start, antwortet der Stellvertreter unavailable, und die Erweiterung gilt als fehlgeschlagen', async () => {
    const plugin = definePlugin({ id: 'kaputt', contract: {}, capabilities: ['message-delivery'], ...base })
    const deliver = vi.fn()
    const broken = defineMainPlugin(plugin, {
      provides: () => {
        throw new Error('kaputt')
      },
      routes: () => ({}),
      capabilities: { 'message-delivery': () => ({ deliver }) }
    })
    const capabilities = createCapabilities(() => ['kaputt'])
    const settings = createSettings({
      store: jsonSettings(fakeAppData()),
      broadcast: vi.fn(),
      log: { info: vi.fn(), ...log }
    })
    let failures: () => ReadonlyMap<string, string> = () => new Map()
    routeHarness<Page>((router) => {
      failures = switchMainPlugins([broken], router, {}, log, { settings, capabilities }).failures
    })
    expect(await capabilities.get('message-delivery')?.deliver(message)).toEqual({ reason: 'unavailable' })
    expect(deliver).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(failures()).toEqual(new Map([['kaputt', 'load-failed']])))
    expect(capabilities.get('message-delivery')).toBeUndefined()
  })

  it('eine Antwort vor dem Start (idle) gilt ohne Start; gestartet antwortet die Umsetzung (eine Regel mit ownSessions)', async () => {
    const plugin = definePlugin({
      id: 'still',
      contract: { still: { ping: ping('still') } },
      capabilities: ['message-delivery'],
      ...base
    })
    const provided = vi.fn()
    const early = vi.fn(() => ({ deliver: async () => ({ reason: 'uncertain' as const }) }))
    const still = defineMainPlugin(plugin, {
      provides: () => void provided(),
      routes: (router) => ({ still: router.area(plugin.contract.still, { ping: () => 'still' }) }),
      capabilities: { 'message-delivery': () => ({ deliver: async () => ({ value: { threadId: 'nachher' } }) }) },
      idle: { 'message-delivery': early }
    })
    const capabilities = createCapabilities(() => ['still'])
    const route = routeHarness<Page>((router) => {
      startSwitched([still], router, {}, log, { capabilities })
    })
    expect(await capabilities.get('message-delivery')?.deliver(message)).toEqual({ reason: 'uncertain' })
    expect(await capabilities.get('message-delivery')?.deliver(message)).toEqual({ reason: 'uncertain' })
    expect(provided).not.toHaveBeenCalled()
    // Die Antworten vor dem Start entstehen einmal, nach dem Start nicht wieder.
    expect(early).toHaveBeenCalledOnce()
    expect(await route.call(plugin.contract.still.ping, undefined, fakePage(1))).toBe('still')
    expect(await capabilities.get('message-delivery')?.deliver(message)).toEqual({ value: { threadId: 'nachher' } })
    expect(early).toHaveBeenCalledOnce()
  })
})

describe('Der Behälter der Fähigkeiten (aus probe.test.ts, vorher agentDelivery)', () => {
  it('die Zustellung für den Kern: die erste Erweiterung der Liste, die eine bietet; abgemeldet die nächste', async () => {
    const capabilities = createCapabilities(() => ['ohne', 'erste', 'zweite'])
    const first = vi.fn(async () => ({ value: { threadId: 'a' } }))
    const second = vi.fn(async () => ({ reason: 'uncertain' as const }))
    // In umgekehrter Folge angemeldet: Es zählt die Liste, nicht die Anmeldung.
    capabilities.add('zweite', 'message-delivery', { deliver: second })
    const added = capabilities.add('erste', 'message-delivery', { deliver: first })
    expect(await capabilities.get('message-delivery')?.deliver(message)).toEqual({ value: { threadId: 'a' } })
    expect(first).toHaveBeenCalledWith(message)
    added.dispose()
    expect(await capabilities.get('message-delivery')?.deliver(message)).toEqual({ reason: 'uncertain' })
  })
})

describe('Werkzeugsätze für Sessions nur vom Kern (session-tools, erweiterungen/32, Entscheidung 7)', () => {
  const none = async () => ({ value: undefined })
  const impl = { start: none, bind: none, cancel: none, wake: none }

  it('add nimmt session-tools von keiner id außerhalb der Liste des Kerns an', () => {
    const error = vi.fn()
    const capabilities = createCapabilities(() => ['extension-development'], undefined, { error })
    capabilities.add('probe-user', 'session-tools', impl)
    expect(capabilities.all('session-tools')).toEqual([])
    expect(error).toHaveBeenCalledWith(expect.stringContaining('session-tools'), 'probe-user')
  })

  it('viele Anbieter des Kerns gelten zusammen, in der Folge der Liste', () => {
    const capabilities = createCapabilities(() => ['erste', 'zweite'])
    const second = { ...impl }
    const first = { ...impl }
    capabilities.add('zweite', 'session-tools', second)
    const added = capabilities.add('erste', 'session-tools', first)
    expect(capabilities.all('session-tools')).toEqual([first, second])
    added.dispose()
    expect(capabilities.all('session-tools')).toEqual([second])
  })
})
