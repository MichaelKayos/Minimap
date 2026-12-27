import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { buildKeyOverview, commandPlaces } from '@src/shared/key-overview'
import { definePlugin } from '@src/shared/plugins/define'
import { inMenuOrder, overviewPlacesOf } from '@src/shared/plugins/registry'

// Eine Probe-Erweiterung mit Taste, neben dem Systemmonitor aus der Liste der Kern-Erweiterungen (erweiterungen/04).
const probe = definePlugin({
  id: 'probe',
  contract: {},
  messages: { de: { probe: { menu: 'Probe' } }, en: { probe: { menu: 'Probe' } } },
  settings: {},
  menuCommands: {
    open: {
      title: (m) => m.probe.menu,
      keys: 'Mod+Shift+0',
      menu: 'diagnostics',
      section: 'probe',
      overview: { area: 'general', before: 'app-search' }
    }
  },
  pages: {}
})

describe('Folge der Übersicht der Kürzel (erweiterungen/03)', () => {
  it('die Zeilen eines Bereichs folgen der Folge von commandPlaces', () => {
    const general = buildKeyOverview({ host: 'linux', window: 'environment', m: messagesFor('de') }).find(
      (area) => area.id === 'general'
    )
    const placed = Object.keys(commandPlaces)
    const ids = (general?.rows ?? []).flatMap((row) => row.ids).filter((id) => placed.includes(id))
    expect(ids).toEqual([...ids].sort((a, b) => placed.indexOf(a) - placed.indexOf(b)))
    // Den Platz des Systemmonitors nach „Tastenkürzel“ hält tests/unit/shared/plugins/system-monitor.test.ts fest.
    expect(ids).toContain('key-overview')
  })

  it('ein Befehl einer Erweiterung steht an seinem Platz `overview.before`, nicht am Anfang', () => {
    const places = Object.keys(inMenuOrder(commandPlaces, overviewPlacesOf([probe])))
    expect(places.indexOf('open')).toBe(places.indexOf('app-search') - 1)
    expect(places.indexOf('open')).toBeGreaterThan(places.indexOf('key-overview'))
  })

  it('ein unbekannter Platz lässt den Start scheitern', () => {
    const lost = {
      ...probe,
      menuCommands: { open: { ...probe.menuCommands.open, overview: { area: 'general', before: 'weg' } } }
    } as const
    expect(() => inMenuOrder(commandPlaces, overviewPlacesOf([lost]))).toThrow('plugin-unknown-before:open:weg')
  })
})
