/**
 * Der Befehl „Neue Erweiterung…“ der Erweiterungs-Entwicklung (erweiterungen/32, Kriterien 9 und 10, aus 21): Er
 * steht im Befehlsregister wie die anderen Befehle der Oberfläche, die Suche findet ihn in de und en mit dem Text aus
 * dem Katalog der Erweiterung, und er öffnet ihre Zeile in Einstellungen › Erweiterungen. Ist sie aus, fehlt er in der
 * Suche; in der Übersicht der Kürzel steht er nie, weil er kein Kürzel hat. Der abgesicherte Start hält nur
 * Nutzer-Erweiterungen an: Der Befehl gilt dort wie ihr Abschnitt, solange die Erweiterung an ist.
 */
import { describe, expect, it, vi } from 'vitest'
import { uiCommands } from '@src/shared/commands'
import { messagesFor } from '@src/shared/i18n'
import { buildKeyOverview } from '@src/shared/key-overview'
import { corePlugins } from '@src/shared/plugins'
import { stoppedCommands } from '@src/shared/plugins/registry'
import { switchedOff, type PluginSwitches } from '@src/shared/plugins/order'
import { actionSource } from '@src/renderer/src/search/sources/actions'
import { settingsOpeners } from '@src/renderer/src/search/settings-openers'

const signal = new AbortController().signal
const on: PluginSwitches = { 'extension-development': 'on' }

/** Die Quelle „Aktionen“ wie in `use-search-sources.ts`: der Schalter allein entscheidet, nicht der abgesicherte Start. */
function search(language: 'de' | 'en', switches: PluginSwitches) {
  const stopped = stoppedCommands(corePlugins, switchedOff(corePlugins, switches))
  const open = vi.fn()
  const actions = actionSource({
    read: () => ({
      messages: messagesFor(language),
      state: { host: 'linux', inEnvironment: true, claudeReady: true, recording: false },
      fileOpen: false,
      stopped,
      ui: settingsOpeners(corePlugins, stopped, open)
    }),
    run: vi.fn()
  })
  return { actions, open, stopped }
}

describe('„Neue Erweiterung…“ in der Suche (erweiterungen/32)', () => {
  it.each([
    ['de', 'Neue Erweiterung', 'Neue Erweiterung…'],
    ['en', 'New extension', 'New extension…']
  ] as const)('%s: gefunden mit dem Text der Erweiterung; er öffnet ihre Zeile', (language, query, title) => {
    const { actions, open } = search(language, on)
    const hit = actions.search(query, signal).find(({ id }) => id === 'new-extension')
    expect(hit?.parts.map(({ text }) => text).join('')).toBe(title)
    actions.open(hit!, 'here')
    expect(open).toHaveBeenCalledWith('extension-development')
  })

  it('aus (wie nach einer frischen Installation): nicht in der Suche, gesperrt wie jeder Befehl einer gestoppten Erweiterung', () => {
    const { actions, stopped } = search('de', {})
    expect(stopped.has('new-extension')).toBe(true)
    expect(actions.search('Neue Erweiterung', signal).map(({ id }) => id)).not.toContain('new-extension')
  })
})

describe('„Neue Erweiterung…“ im Befehlsregister (erweiterungen/32)', () => {
  it('steht im Register der Befehle der Oberfläche, ohne Kürzel', () => {
    expect(uiCommands['new-extension'].title(messagesFor('de'))).toBe('Neue Erweiterung…')
    expect('keys' in uiCommands['new-extension']).toBe(false)
  })

  it('in der Übersicht der Kürzel nie, ob an oder aus', () => {
    for (const switches of [on, {}]) {
      const stopped = stoppedCommands(corePlugins, switchedOff(corePlugins, switches))
      const areas = buildKeyOverview({ host: 'linux', window: 'environment', m: messagesFor('de'), stopped })
      expect(areas.flatMap(({ rows }) => rows.flatMap(({ ids }) => ids))).not.toContain('new-extension')
    }
  })
})
