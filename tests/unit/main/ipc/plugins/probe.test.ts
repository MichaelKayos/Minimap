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
import type { CoreContext } from '@src/main/ipc/plugins/core-context'
import { defineMainPlugin, type PortsOf } from '@src/main/ipc/plugins/define'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakePage } from '@tests/fakes/connection'
import { routeHarness } from '@tests/support/route-harness'
import { startSwitched } from '@tests/support/switched-plugins'

const level = request('probe.level', { in: v.undefined(), out: v.number() })
const probe = definePlugin({
  id: 'probe',
  contract: { probe: { level } },
  messages: { de: {}, en: {} },
  settings: {},
  menuCommands: {},
  pages: {}
})

/** Ein Port, den nur die Probe braucht: Er steht in ihrem `core` unter `ports`. */
interface Gauge {
  read(): number
}

const closed = vi.fn<(root: string) => void>()
const probeMain = defineMainPlugin(probe, {
  fields: { ports: { gauge: true } },
  provides: ({ core }: CoreContext<{ ports: { gauge: Gauge } }>) => ({ level: () => core.ports.gauge.read() }),
  routes: (router, _context, { provided }) => ({
    probe: router.area(probe.contract.probe, { level: provided.level })
  }),
  contributes: {
    running: ({ provided }) => provided.level(),
    closing: (_own, count) => `${count} Proben enden.`,
    keepsAlive: ({ provided }) => provided.level() > 0,
    ownSessions: async () => new Set(['probe-session' as never]),
    environmentOpened: (_own, root) => ({ dispose: () => closed(root) }),
    tray: ({ provided }) => ({ status: `Probe · ${provided.level()}` })
  }
})

const log = { error: vi.fn() }

function compose(list: readonly (typeof probeMain)[]) {
  const contributions = createPluginContributions(log)
  const route = routeHarness<Page>((router) => {
    startSwitched(list, router, { ports: { gauge: { read: () => 2 } } }, log, { contributions })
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
  })

  it('ihr Port steht im Bündel der Erweiterungen, nicht in den Abhängigkeiten des Kerns', () => {
    // Daneben ein Teil, der nichts braucht: Sein `unknown` darf die Ports der anderen nicht schlucken.
    const free = defineMainPlugin(definePlugin({ ...probe, id: 'free', contract: {} }), { routes: () => ({}) })
    const list = [free, probeMain] as const
    const ports: PortsOf<typeof list> = { gauge: { read: () => 1 } }
    // @ts-expect-error Ohne den Port `gauge` übersetzt der Start nicht.
    void (() => startSwitched(list, {} as never, { ports: {} }, log))
    // @ts-expect-error Ein Port, den keine Erweiterung braucht, gehört nicht ins Bündel.
    const unknownPort: PortsOf<typeof list> = { gauge: { read: () => 1 }, nope: 1 }
    expect([ports.gauge.read(), unknownPort.gauge.read()]).toEqual([1, 1])
  })
})
