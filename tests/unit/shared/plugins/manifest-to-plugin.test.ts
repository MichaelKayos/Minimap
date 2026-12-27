/**
 * Ein Manifest als Beschreiber (erweiterungen/25): Aus jedem gültigen Manifest wird ein `Plugin` mit
 * `origin: 'user'`, das die Prüfung beim Eintrag besteht; Befehle, Seiten, Einstellungen, `uses` und Katalog
 * stimmen mit dem Manifest überein.
 */
import nurDaten from '@fixtures/erweiterungen/manifeste/gueltig/nur-daten.json'
import nurEnglisch from '@fixtures/erweiterungen/manifeste/gueltig/nur-englisch.json'
import mitMenue from '@fixtures/erweiterungen/manifeste/gueltig/mit-menue.json'
import vollstaendig from '@fixtures/erweiterungen/manifeste/gueltig/vollstaendig.json'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { readManifest, type ExtensionManifest } from '@src/shared/extension-api/manifest'
import { checkedPlugins, pluginProblem } from '@src/shared/plugins/define'
import { manifestToPlugin, textIn } from '@src/shared/plugins/manifest-to-plugin'
import {
  menuCommandsOf,
  overviewPlacesOf,
  pagesOf,
  paneKindOf,
  settingsOf,
  uiCommandsOf
} from '@src/shared/plugins/registry'
import { menuOrder } from '@src/shared/app-menu-commands'

/** Die gültigen Manifeste aus `fixtures/erweiterungen/manifeste/gueltig/`. */
const FIXTURES: Readonly<Record<string, unknown>> = {
  'nur-daten.json': nurDaten,
  'nur-englisch.json': nurEnglisch,
  'mit-menue.json': mitMenue,
  'vollstaendig.json': vollstaendig
}

function fixture(name: string): ExtensionManifest {
  const read = readManifest(FIXTURES[name])
  if ('reason' in read) throw new Error(`ungültig: ${name}`)
  return read.manifest
}

describe('manifestToPlugin (erweiterungen/25)', () => {
  it.each(Object.keys(FIXTURES))('%s wird ein Plugin mit origin user, das die Prüfung beim Eintrag besteht', (name) => {
    const plugin = manifestToPlugin(fixture(name))
    expect(plugin.origin).toBe('user')
    expect(pluginProblem(plugin)).toBeUndefined()
    expect(() => checkedPlugins([plugin])).not.toThrow()
  })

  it.each(Object.keys(FIXTURES))(
    '%s: ohne Vorgabe des Schalters, ohne Eintrag an (erweiterungen/37, Entscheidung 3)',
    (name) => {
      expect(manifestToPlugin(fixture(name))).not.toHaveProperty('defaultSwitch')
    }
  )

  it('vollständig: Befehle als Befehle der Oberfläche, Titel aus dem eigenen Katalog je Sprache', () => {
    const plugin = manifestToPlugin(fixture('vollstaendig.json'))
    const commands = uiCommandsOf([plugin])
    expect(Object.keys(commands)).toEqual(['ticket-zaehler.zaehlen'])
    expect(commands['ticket-zaehler.zaehlen']?.title(plugin.messages.de)).toBe('Tickets zählen')
    expect(commands['ticket-zaehler.zaehlen']?.title(plugin.messages.en)).toBe('Count tickets')
    expect(plugin.menuCommands).toEqual({})
    expect(plugin.contract).toEqual({})
  })

  it('vollständig: Seiten mit ihren Angaben, Einstellungen als Schemas mit Vorgabe, uses', () => {
    const plugin = manifestToPlugin(fixture('vollstaendig.json'))
    expect(pagesOf([plugin])).toEqual(['ticket-zaehler.uebersicht'])
    expect(plugin.pages).toEqual({ uebersicht: { filter: true } })
    const settings = settingsOf([plugin])
    expect(Object.keys(settings)).toEqual([
      'ticket-zaehler.grenze',
      'ticket-zaehler.nurOffen',
      'ticket-zaehler.ansicht',
      'ticket-zaehler.praefix'
    ])
    expect(v.getDefaults(v.object(settings))).toEqual({
      'ticket-zaehler.grenze': 5,
      'ticket-zaehler.nurOffen': true,
      'ticket-zaehler.ansicht': 'liste',
      'ticket-zaehler.praefix': ''
    })
    expect(v.parse(v.object(settings), { 'ticket-zaehler.grenze': 99 })).toMatchObject({ 'ticket-zaehler.grenze': 5 })
    expect(plugin.settingLabels?.(plugin.messages.de)).toEqual({
      grenze: 'Grenze',
      nurOffen: 'Nur offene',
      ansicht: { title: 'Ansicht', options: { liste: 'liste', raster: 'raster' } },
      praefix: 'Präfix'
    })
    expect(plugin.uses).toEqual(['andere'])
  })

  it('vollständig: de nimmt den deutschen Text mit lang de, en den englischen', () => {
    const plugin = manifestToPlugin(fixture('vollstaendig.json'))
    expect(textIn(plugin.messages.de, 'count')).toEqual({ text: 'Tickets zählen', lang: 'de' })
    expect(textIn(plugin.messages.en, 'count')).toEqual({ text: 'Count tickets', lang: 'en' })
    expect(textIn(plugin.messages.de, 'fehlt')).toBeUndefined()
    expect(plugin.title?.(plugin.messages.de)).toBe('Ticket-Zähler')
  })

  it('nur Englisch: de fällt Text für Text auf en zurück, mit lang en (Q19)', () => {
    const plugin = manifestToPlugin(fixture('nur-englisch.json'))
    expect(textIn(plugin.messages.de, 'greet')).toEqual({ text: 'Greet', lang: 'en' })
    expect(uiCommandsOf([plugin])['nur-englisch.greet']?.title(plugin.messages.de)).toBe('Greet')
  })

  it('ein Schlüssel nur in de fällt weg: Schlüssel kommen aus en', () => {
    const manifest = fixture('nur-englisch.json')
    const plugin = manifestToPlugin({ ...manifest, messages: { en: manifest.messages.en, de: { nurDeutsch: 'x' } } })
    expect(Object.keys(plugin.messages.de)).toEqual(['greet'])
  })

  it('nur Daten: keine Beiträge, der Titel ist der Name des Manifests', () => {
    const plugin = manifestToPlugin(fixture('nur-daten.json'))
    expect(plugin.uiCommands).toEqual({})
    expect(plugin.pages).toEqual({})
    expect(plugin.settings).toEqual({})
    expect(plugin.uses).toEqual([])
    expect(plugin.title?.(plugin.messages.en)).toBe('Nur Daten')
  })
})

describe('Fähigkeiten im Beschreiber (erweiterungen/26)', () => {
  it('reicht capabilities durch; eine Fähigkeit nur des Kerns ist ein Befund plugin-capability', () => {
    const read = readManifest({ ...nurDaten, renderer: 'dist/renderer.js', capabilities: ['agent-directory'] })
    if ('reason' in read) throw new Error(read.issues.join(', '))
    const plugin = manifestToPlugin(read.manifest)
    expect(plugin.capabilities).toEqual(['agent-directory'])
    expect(pluginProblem(plugin)).toBeUndefined()
    const bote = { ...plugin, capabilities: ['review-threads'] }
    expect(pluginProblem(bote)).toBe(`plugin-capability:${plugin.id}:review-threads`)
  })

  it('eine Kern-Erweiterung mit einem Namen außerhalb des Katalogs fällt beim Laden der Liste auf', () => {
    const plugin = manifestToPlugin(fixture('nur-daten.json'))
    const core = { ...plugin, origin: 'core' as const, capabilities: ['gibt-es-nicht'] }
    expect(pluginProblem(core)).toBe(`plugin-capability:${plugin.id}:gibt-es-nicht`)
    expect(() => checkedPlugins([core])).toThrow('plugin-capability')
  })

  it('mit Menü (erweiterungen/28): mit menu ins App-Menü (ans Fenster, Abschnitt ab Werk ext-<id>), ohne als Befehl der Oberfläche, nie beides', () => {
    const plugin = manifestToPlugin(fixture('mit-menue.json'))
    const menu = menuCommandsOf([plugin])
    expect(Object.keys(menu)).toEqual(['menue-zaehler.zaehlen', 'menue-zaehler.leeren'])
    expect(menu['menue-zaehler.zaehlen']).toMatchObject({
      menu: 'view',
      section: 'ext-menue-zaehler',
      window: true,
      keys: 'Mod+Alt+K'
    })
    expect(menu['menue-zaehler.leeren']).toMatchObject({ menu: 'file', section: 'zaehler', before: 'open-folder' })
    expect(menu['menue-zaehler.zaehlen']?.title(plugin.messages.de)).toBe('Zählen')
    expect(
      menu['menue-zaehler.zaehlen']?.enabled?.({
        host: 'linux',
        inEnvironment: false,
        claudeReady: true,
        recording: false
      })
    ).toBe(false)
    const ui = uiCommandsOf([plugin])
    expect(Object.keys(ui)).toEqual(['menue-zaehler.zeigen'])
    expect(ui['menue-zaehler.zeigen']).toMatchObject({ scope: 'window' })
    // Englisch als Rückfall für den deutschen Titel (Q19).
    expect(ui['menue-zaehler.zeigen']?.title(plugin.messages.de)).toBe('Show count')
    expect(overviewPlacesOf([plugin])).toEqual({
      'menue-zaehler.zaehlen': { area: 'general', before: 'key-overview' },
      'menue-zaehler.zeigen': { area: 'view' }
    })
    const user = Object.entries(menu).map(([id, command]) => ({ id, ...command }))
    expect(menuOrder(['about', 'open-folder'], user).map((one) => (typeof one === 'string' ? one : one.id))).toEqual([
      'about',
      'menue-zaehler.leeren',
      'open-folder',
      'menue-zaehler.zaehlen'
    ])
  })
})

describe('Inhaltsarten im Beschreiber (erweiterungen/24)', () => {
  it('vollständig: paneKinds mit ihren Endungen; die Datei gehört der Art im Namensraum der Erweiterung', () => {
    const plugin = manifestToPlugin(fixture('vollstaendig.json'))
    expect(plugin.paneKinds).toEqual({ zaehlung: { files: ['.count'] } })
    expect(paneKindOf([plugin], 'a.count')).toEqual({ plugin: 'ticket-zaehler', kind: 'ticket-zaehler.zaehlung' })
    expect(paneKindOf([plugin], 'a.md')).toBeUndefined()
  })
})
