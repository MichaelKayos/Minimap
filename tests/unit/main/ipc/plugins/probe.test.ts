/**
 * Probe „Entfernen“ im Hauptprozess (erweiterungen/05): Eine Probe-Erweiterung trägt zu jedem Behälter bei, den
 * heute die Inbox braucht (Beenden, Hintergrund, Sessions, offene Ordner, Tray), bringt einen eigenen Port mit und
 * bietet einen Dienst. Was der Zusammenbau sieht, hängt nur an der Liste: Ohne den Eintrag bleibt jeder Behälter
 * leer, und keine Datei des Kerns nennt die Probe.
 */
import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { request } from '@src/shared/contract/define'
import { definePlugin } from '@src/shared/plugins/define'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { defineMainPlugin, startMainPlugins, type PortsOf } from '@src/main/ipc/plugins/define'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'

const level = request('probe.level', { in: v.undefined(), out: v.number() })
const probe = definePlugin({
  id: 'probe',
  contract: { probe: { level } },
  messages: { de: {}, en: {} },
  settings: {},
  menuCommands: {},
  pages: {}
})

/** Ein Port, den nur die Probe braucht: Er steht in ihren `Parts` unter `ports`. */
interface Gauge {
  read(): number
}

const closed = vi.fn<(root: string) => void>()
const probeMain = defineMainPlugin(probe, {
  provides: (parts: { ports: { gauge: Gauge } }) => ({ level: () => parts.ports.gauge.read() }),
  routes: (router, _parts, { provided }) => ({ probe: router.area(probe.contract.probe, { level: provided.level }) }),
  contributes: ({ provided }) => ({
    running: provided.level,
    closing: (count) => `${count} Proben enden.`,
    keepsAlive: () => provided.level() > 0,
    ownSessions: async () => new Set(['probe-session' as never]),
    environmentOpened: (root) => ({ dispose: () => closed(root) }),
    tray: () => ({ status: `Probe · ${provided.level()}` }),
    agentDelivery: async (root, { text }) => ({ ok: true, threadId: `${root}:${text}` })
  })
})

const log = { error: vi.fn() }

function compose(list: readonly (typeof probeMain)[]) {
  const contributions = createPluginContributions(log)
  const route = routeHarness<Page>((router) => {
    startMainPlugins(list, router, { ports: { gauge: { read: () => 2 } } }, log, { contributions })
  })
  return { contributions, route }
}

describe('Probe-Erweiterung mit Beiträgen zu allen Behältern des Hauptprozesses (erweiterungen/05)', () => {
  it('in der Liste: Routen, Port und jeder Beitrag kommen beim Kern an', async () => {
    const { contributions, route } = compose([probeMain])
    expect(await route.call(level, undefined, fakePage(1))).toBe(2)
    expect(contributions.running()).toBe(2)
    expect(contributions.runningWork()).toEqual(['2 Proben enden.'])
    expect(contributions.keepsAlive()).toBe(true)
    expect([...(await contributions.ownSessions())]).toEqual(['probe-session'])
    expect(contributions.tray()).toEqual([{ status: 'Probe · 2' }])
    contributions.environmentOpened('/p' as never).dispose()
    expect(closed).toHaveBeenCalledWith('/p')
    expect(await contributions.agentDelivery('/p' as never, { text: 'Hallo', target: 'human:local' })).toEqual({
      ok: true,
      threadId: '/p:Hallo'
    })
  })

  it('aus der Liste genommen: kein Behälter kennt sie, nichts sonst ändert sich', async () => {
    closed.mockClear()
    const { contributions, route } = compose([])
    await expect(route.call(level, undefined, fakePage(1))).rejects.toThrow('Kein Handler für probe.level.')
    expect(contributions.running()).toBe(0)
    expect(contributions.runningWork()).toEqual([])
    expect(contributions.keepsAlive()).toBe(false)
    expect((await contributions.ownSessions()).size).toBe(0)
    expect(contributions.tray()).toEqual([])
    contributions.environmentOpened('/p' as never).dispose()
    expect(closed).not.toHaveBeenCalled()
    expect(contributions.agentDelivery('/p' as never, { text: 'Hallo', target: 'human:local' })).toBeUndefined()
  })

  it('die Zustellung für den Kern (erweiterungen/18): die erste Erweiterung, die eine bietet; abgemeldet keine', async () => {
    const contributions = createPluginContributions(log)
    const first = vi.fn(async () => ({ ok: true as const, threadId: 'a' }))
    const second = vi.fn(async () => ({ ok: false as const, failure: 'uncertain' as const }))
    contributions.add('ohne', { running: () => 0 })
    const added = contributions.add('erste', { agentDelivery: first })
    contributions.add('zweite', { agentDelivery: second })
    const message = { text: 'Fertig', target: 'human:local' }
    expect(await contributions.agentDelivery('/p' as never, message)).toEqual({ ok: true, threadId: 'a' })
    expect(first).toHaveBeenCalledWith('/p', message)
    added.dispose()
    expect(await contributions.agentDelivery('/p' as never, message)).toEqual({ ok: false, failure: 'uncertain' })
  })

  it('ihr Port steht im Bündel der Erweiterungen, nicht in den Abhängigkeiten des Kerns', () => {
    // Daneben ein Teil, der nichts braucht: Sein `unknown` darf die Ports der anderen nicht schlucken.
    const free = defineMainPlugin(definePlugin({ ...probe, id: 'free', contract: {} }), { routes: () => ({}) })
    const list = [free, probeMain] as const
    const ports: PortsOf<typeof list> = { gauge: { read: () => 1 } }
    // @ts-expect-error Ohne den Port `gauge` übersetzt der Start nicht.
    void (() => startMainPlugins(list, {} as never, { ports: {} }, log))
    // @ts-expect-error Ein Port, den keine Erweiterung braucht, gehört nicht ins Bündel.
    const unknownPort: PortsOf<typeof list> = { gauge: { read: () => 1 }, nope: 1 }
    expect([ports.gauge.read(), unknownPort.gauge.read()]).toEqual([1, 1])
  })
})
