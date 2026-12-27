import { describe, expect, it } from 'vitest'
import { uiCommands } from '@src/shared/commands'
import { commandPlaces } from '@src/shared/key-overview'
import { corePlugins } from '@src/shared/plugins'
import { checkedPlugins, definePlugin } from '@src/shared/plugins/define'
import { overviewPlacesOf, uiCommandsOf, withPlugins } from '@src/shared/plugins/registry'
import { createFakeTransport } from '@tests/support/fake-transport'
import { pluginDefaults, samplePlugins } from '@tests/web/plugin-samples'

// Die Probe-Erweiterung bringt einen Befehl der Oberfläche mit Platz in der Übersicht (erweiterungen/05).
const probe = definePlugin({
  id: 'probe',
  contract: {},
  messages: {
    de: { probe: { search: 'In der Probe suchen', where: 'in der Probe' } },
    en: { probe: { search: 'Search the probe', where: 'in the probe' } }
  },
  settings: {},
  menuCommands: {},
  pages: {},
  uiCommands: {
    'probe-search': {
      title: (m) => m.probe.search,
      keys: 'Mod+F',
      scope: 'probe',
      overview: { area: 'search', before: 'go-backToGrid', where: (m) => m.probe.where }
    }
  }
})
const messages = { probe: { search: 'In der Probe suchen', where: 'in der Probe' } }

describe('Befehle der Oberfläche aus der Liste (erweiterungen/05)', () => {
  it('kommen aus den Daten der Erweiterung; ohne sie aus der Liste gibt es sie nicht', () => {
    const commands = uiCommandsOf<[typeof probe], typeof messages>([probe])
    expect(Object.keys(commands)).toEqual(['probe-search'])
    expect(commands['probe-search'].title(messages)).toBe('In der Probe suchen')
    expect(commands['probe-search']).toMatchObject({ keys: 'Mod+F', scope: 'probe' })
    expect(commands['probe-search']).not.toHaveProperty('overview')
    expect(uiCommandsOf([])).toEqual({})
  })

  it('ihr Platz in der Übersicht der Kürzel steht in den Daten, mit dem Ort aus dem eigenen Katalog', () => {
    const places = overviewPlacesOf([probe])
    expect(Object.keys(places)).toEqual(['probe-search'])
    expect(places['probe-search'].where?.(messages)).toBe('in der Probe')
    expect(overviewPlacesOf([])).toEqual({})
  })

  it('das Register trägt den Kern und die Kern-Erweiterungen; ein Name des Kerns scheitert beim Übersetzen', () => {
    expect(Object.keys(uiCommands)).toEqual(
      expect.arrayContaining(['app-search', ...Object.keys(uiCommandsOf(corePlugins))])
    )
    expect(Object.keys(commandPlaces)).toEqual(expect.arrayContaining(['app-search']))
    const clash = { ...probe, uiCommands: { 'app-search': probe.uiCommands?.['probe-search'] ?? { title: () => '' } } }
    // @ts-expect-error `app-search` hat der Kern schon (`plugin-collision:app-search`).
    void (() => withPlugins(uiCommands, uiCommandsOf([clash] as const)))
  })

  it('der Titel liest nur den eigenen Katalog', () => {
    definePlugin({
      ...probe,
      // @ts-expect-error Der Titel kennt nur den Katalog der eigenen Erweiterung, nicht `Messages`.
      uiCommands: { other: { title: (m) => m.menu.file.label } }
    })
    expect(() => checkedPlugins([{ ...probe, uiCommands: { 'Suche bitte': {} as never } }])).toThrow(
      'plugin-command-id:probe:Suche bitte'
    )
  })
})

describe('Beispieldaten der Erweiterungen in tests/web/plugins (erweiterungen/05)', () => {
  it('gelten für die Erweiterungen der Liste, ohne Sammelstelle', () => {
    const fake = createFakeTransport()
    const answered: string[] = []
    const answer: typeof fake.answer = (entry, handler) => {
      answered.push(entry.channel)
      fake.answer(entry, handler)
    }
    samplePlugins({ ...fake, answer })
    pluginDefaults({ answer })
    const listed: readonly { id: string }[] = corePlugins
    expect(answered.includes('monitor.watch')).toBe(listed.some(({ id }) => id === 'system-monitor'))
  })
})
