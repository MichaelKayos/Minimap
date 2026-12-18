import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { corePlugins } from '@src/shared/plugins'
import { definePlugin } from '@src/shared/plugins/define'
import { switchedOrder } from '@src/shared/plugins/order'
import { coreEntries } from '@src/renderer/src/extensions/core-entries'

// Probe-Erweiterungen mit Einstellungen aus ihrem Schema (erweiterungen/07, Q18).
const messages = {
  de: { probe: { title: 'Probe', theme: 'Farbe', dark: 'Dunkel', light: 'Hell', limit: 'Grenze' } },
  en: { probe: { title: 'Probe', theme: 'Colour', dark: 'Dark', light: 'Light', limit: 'Limit' } }
}
const probe = definePlugin({
  id: 'probe',
  title: (m) => m.probe.title,
  contract: {},
  messages,
  settings: {
    probeTheme: v.optional(v.picklist(['dark', 'light']), 'dark'),
    probeLimit: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(9)), 3),
    probeName: v.optional(v.string(), ''),
    probeOn: v.optional(v.boolean(), true),
    probeList: v.optional(v.array(v.string()), () => [])
  },
  settingLabels: (m) => ({
    probeTheme: { title: m.probe.theme, options: { dark: m.probe.dark, light: m.probe.light } },
    probeLimit: m.probe.limit
  }),
  menuCommands: {},
  pages: {}
})
const user = definePlugin({
  id: 'user-probe',
  origin: 'user',
  uses: ['probe'],
  contract: {},
  messages: { de: {}, en: {} },
  settings: {},
  menuCommands: {},
  pages: {}
})

describe('Einträge der Kern-Erweiterungen für die Liste (erweiterungen/07)', () => {
  it('der Systemmonitor steht mit seinem Namen aus dem Katalog, ohne Version, als „an“', () => {
    const entries = coreEntries(corePlugins, switchedOrder(corePlugins, []).states, {}, 'de')
    expect(entries).toEqual([
      {
        id: 'system-monitor',
        name: { de: 'Systemmonitor', en: 'System monitor' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main'
      },
      // Die Inbox, die Canvas und die Worktrees sind seit erweiterungen/08 Kern-Erweiterungen.
      { id: 'inbox', name: { de: 'Inbox', en: 'Inbox' }, origin: 'core', state: { kind: 'on' }, parts: 'main' },
      { id: 'canvas', name: { de: 'Canvas', en: 'Canvas' }, origin: 'core', state: { kind: 'on' }, parts: 'main' },
      {
        id: 'worktrees',
        name: { de: 'Worktrees', en: 'Worktrees' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main'
      },
      // Die Interaktionsseiten („Entscheidungen“) ebenso, abschaltbar wie die Inbox.
      {
        id: 'interactions',
        name: { de: 'Entscheidungen', en: 'Decisions' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main'
      }
    ])
  })

  it('der Zustand folgt dem Schalter: aus, und wer eine abgeschaltete nutzt, braucht sie (mit ihrem Namen)', () => {
    const states = switchedOrder([probe, user], ['probe']).states
    const entries = coreEntries([probe, user], states, {}, 'de')
    expect(entries.map(({ state }) => state)).toEqual([{ kind: 'off' }, { kind: 'needs', dependency: 'Probe' }])
    // Ohne Titel steht die Kennung.
    expect(entries[1]?.name).toEqual({ en: 'user-probe' })
  })

  it('schlug ihr Start im Hauptprozess fehl: fehlgeschlagen mit Grund; wer sie nutzt, braucht sie (erweiterungen/07)', () => {
    const failures = new Map([['probe', 'load-failed' as const]])
    const states = switchedOrder([probe, user], ['probe']).states
    const entries = coreEntries([probe, user], states, {}, 'de', failures)
    expect(entries.map(({ state }) => state)).toEqual([
      { kind: 'failed', reason: 'load-failed' },
      { kind: 'needs', dependency: 'Probe' }
    ])
  })

  it('Einstellungen aus dem Schema: Auswahl, Zahl mit Grenzen, Text, Häkchen; der Wert aus den Einstellungen', () => {
    const states = switchedOrder([probe], []).states
    const [entry] = coreEntries([probe], states, { probeTheme: 'light', probeLimit: 5 }, 'de')
    expect(entry?.settings).toEqual([
      {
        key: 'probeTheme',
        label: { de: 'Farbe', en: 'Colour' },
        kind: 'choice',
        value: 'light',
        options: [
          { value: 'dark', label: { de: 'Dunkel', en: 'Dark' } },
          { value: 'light', label: { de: 'Hell', en: 'Light' } }
        ]
      },
      { key: 'probeLimit', label: { de: 'Grenze', en: 'Limit' }, kind: 'number', value: 5, min: 1, max: 9 },
      // Ohne Beschriftung steht der Schlüssel; ohne gespeicherten Wert die Vorgabe.
      { key: 'probeName', label: { en: 'probeName' }, kind: 'text', value: '' },
      { key: 'probeOn', label: { en: 'probeOn' }, kind: 'boolean', value: true }
    ])
  })
})
