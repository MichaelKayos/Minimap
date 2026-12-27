import { describe, expect, it } from 'vitest'
import { corePlugins } from '@src/shared/plugins'
import { definePlugin } from '@src/shared/plugins/define'
import { inPluginOrder } from '@src/shared/plugins/parts-by-id'
import { pagesOf } from '@src/shared/plugins/registry'
import { pluginPages, rendererPlugins } from '@src/renderer/src/plugins'
import { defineRendererPlugin, type RendererPartsById } from '@src/renderer/src/plugins/define'

// Eine Probe-Erweiterung für die Prüfungen, die die Liste der Kern-Erweiterungen nicht zeigt (erweiterungen/03).
const probe = definePlugin({
  id: 'probe',
  contract: {},
  messages: { de: { probe: { menu: 'Probe' } }, en: { probe: { menu: 'Probe' } } },
  settings: {},
  menuCommands: {
    open: { title: (m) => m.probe.menu, menu: 'diagnostics', section: 'probe', window: true },
    log: { title: (m) => m.probe.menu, menu: 'help', section: 'probe' }
  },
  pages: { probe: { filter: true }, later: {} }
})
const page = {}

describe('Renderer-Teile der Erweiterungen (erweiterungen/03)', () => {
  it('die Liste folgt den Kern-Erweiterungen, ihre Seiten denen der Daten', () => {
    // Breit typisiert: Auch eine leere Liste übersetzt (Probe „Entfernen“, erweiterungen/04).
    const parts: readonly { plugin: { id: string } }[] = inPluginOrder(corePlugins, rendererPlugins)
    const plugins: readonly { id: string }[] = corePlugins
    expect(parts.map(({ plugin }) => plugin.id)).toEqual(plugins.map(({ id }) => id))
    expect(pluginPages.map(([kind]) => kind)).toEqual(pagesOf(corePlugins))
  })

  it('eine Seite ist gleich geladen oder lazy', () => {
    const part = defineRendererPlugin(probe, {
      pages: { probe: { component: page }, later: { load: async () => ({ default: page }) } }
    })
    expect(Object.keys(part.pages)).toEqual(['probe', 'later'])
  })

  it('die Typprüfung verlangt jeden Teil und jede Seite; Befehle ans Fenster haben keinen Code (erweiterungen/19)', () => {
    // @ts-expect-error Der Teil von `probe` fehlt (TS1360).
    void ({} as const satisfies RendererPartsById<[typeof probe]>)
    defineRendererPlugin(probe, {
      // @ts-expect-error Die Seite `later` fehlt.
      pages: { probe: { component: page } }
    })
    defineRendererPlugin(probe, {
      pages: { probe: { component: page }, later: { component: page } },
      // @ts-expect-error Fabriken für Befehle gibt es nicht mehr; ein Befehl nennt mit `opens`, was er öffnet.
      commands: {}
    })
  })

  it('`opens` nimmt eine eigene Seite oder den eigenen Abschnitt der Einstellungen, keine fremde Seite', () => {
    const command = { title: () => 'Probe', menu: 'diagnostics', section: 'probe', window: true } as const
    const withOpens = definePlugin({ ...probe, menuCommands: { open: { ...command, opens: 'later' } } })
    definePlugin({ ...probe, menuCommands: { open: { ...command, opens: { settings: true } } } })
    // @ts-expect-error `monitor` ist keine Seite der Probe.
    definePlugin({ ...probe, menuCommands: { open: { ...command, opens: 'monitor' } } })
    expect(withOpens.menuCommands.open.opens).toBe('later')
  })
})
