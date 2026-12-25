import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { corePlugins } from '@src/shared/plugins'
import { definePlugin } from '@src/shared/plugins/define'
import { switchedOrder } from '@src/shared/plugins/order'
import { coreEntries } from '@src/renderer/src/extensions/core-entries'
import { probeManifest, userProbe } from '@tests/support/user-probe'
import { hasSwitch } from '@src/renderer/src/extensions/extension-view'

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
// Eine Nutzer-Erweiterung entsteht aus ihrem Manifest (erweiterungen/25); hier ohne Titel, wie ohne `name` im Katalog.
const { title: _title, ...user } = userProbe(probeManifest('user-probe', { uses: ['probe'] }))

describe('Einträge der Kern-Erweiterungen für die Liste (erweiterungen/07)', () => {
  it('der Systemmonitor steht mit seinem Namen aus dem Katalog, ohne Version, als „an“', () => {
    const entries = coreEntries(corePlugins, switchedOrder(corePlugins, []).states, {}, 'de')
    expect(entries).toEqual([
      // Git ist seit architecture/130 eine feste Kern-Erweiterung: ohne Schalter, als „fest“.
      {
        id: 'git',
        name: { de: 'Git', en: 'Git' },
        origin: 'core',
        state: { kind: 'fixed' },
        parts: 'main',
        fixed: true
      },
      {
        id: 'git-control-center',
        name: { de: 'Git-Kontrollzentrum', en: 'Git Control Center' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main'
      },
      // Das Design-Studio ist seit erweiterungen/36 eine Kern-Erweiterung, frisch an; vor dem Systemmonitor wie im Ribbon.
      {
        id: 'design-studio',
        name: { de: 'Design-Studio', en: 'Design Studio' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main'
      },
      // Die Assistenten des Studios seit erweiterungen/31, frisch an; nach dem Studio, das sie nutzen.
      {
        id: 'studio-assistants',
        name: { de: 'Assistenten des Studios', en: 'Studio assistants' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main'
      },
      {
        id: 'system-monitor',
        name: { de: 'Systemmonitor', en: 'System monitor' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main'
      },
      {
        id: 'harness-details',
        settings: [
          {
            key: 'alwaysSaveLogs',
            kind: 'boolean',
            label: { de: 'Protokolle immer speichern', en: 'Always save logs' },
            value: false
          }
        ],
        name: { de: 'Harness-Details', en: 'Harness details' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main'
      },
      // Die Inbox, die Canvas und die Worktrees sind seit erweiterungen/08 Kern-Erweiterungen.
      { id: 'inbox', name: { de: 'Inbox', en: 'Inbox' }, origin: 'core', state: { kind: 'on' }, parts: 'main' },
      { id: 'canvas', name: { de: 'Canvas', en: 'Canvas' }, origin: 'core', state: { kind: 'on' }, parts: 'main' },
      {
        id: 'diagrams',
        name: { de: 'Diagramme', en: 'Diagrams' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main'
      },
      {
        id: 'worktrees',
        name: { de: 'Worktrees', en: 'Worktrees' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main'
      },
      // Die Interaktionsseiten („Entscheidungen“) ebenso, abschaltbar wie die Inbox, mit der Vorgabe für alle
      // Ordner (Ticket 10, Q75).
      {
        id: 'interactions',
        name: { de: 'Entscheidungen', en: 'Decisions' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main',
        settings: [
          {
            key: 'interactionsDefault',
            kind: 'boolean',
            label: { de: 'Für alle Ordner ein', en: 'On for all folders' },
            value: false
          },
          {
            key: 'interactionsSkill',
            kind: 'boolean',
            label: { de: 'Skill minimap-interactions für Agenten', en: 'Skill minimap-interactions for agents' },
            value: false
          }
        ]
      },
      {
        id: 'pull-requests',
        name: { de: 'Pull Requests', en: 'Pull requests' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main',
        settings: [
          {
            key: 'pullRequestsAtOnce',
            kind: 'number',
            label: { de: 'Pull Requests zugleich', en: 'Pull requests at once' },
            value: 3,
            min: 1,
            max: 50
          },
          {
            key: 'pullRequestsInterval',
            kind: 'number',
            label: { de: 'Minuten zwischen Abfragen', en: 'Minutes between reads' },
            value: 5,
            min: 1,
            max: 60
          }
        ]
      },
      {
        id: 'github-control-center',
        name: { de: 'GitHub-Kontrollzentrum', en: 'GitHub Control Center' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main'
      },
      {
        id: 'azure-devops',
        name: { de: 'Azure DevOps', en: 'Azure DevOps' },
        origin: 'core',
        state: { kind: 'on' },
        parts: 'main'
      },
      // Die Erweiterungs-Entwicklung ist seit erweiterungen/32 eine Kern-Erweiterung; hier ist keine abgeschaltet.
      {
        id: 'extension-development',
        name: { de: 'Erweiterungs-Entwicklung', en: 'Extension development' },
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

  it('eine feste steht als „fest“, auch mit gespeichertem „aus“; schlug ihr Start fehl, fehlgeschlagen (architecture/130)', () => {
    const fixed = { ...probe, switch: 'fixed' as const }
    const states = switchedOrder([fixed, user], ['probe']).states
    expect(coreEntries([fixed, user], states, {}, 'de').map(({ state }) => state)).toEqual([
      { kind: 'fixed' },
      { kind: 'on' }
    ])
    const failures = new Map([['probe', 'load-failed' as const]])
    const failed = switchedOrder([fixed, user], [], ['probe']).states
    const entries = coreEntries([fixed, user], failed, {}, 'de', failures)
    expect(entries.map(({ state }) => state)).toEqual([
      { kind: 'failed', reason: 'load-failed' },
      { kind: 'needs', dependency: 'Probe' }
    ])
    // Auch fehlgeschlagen ohne Schalter: Ein- und Ausschalten wirkte bei ihr nicht.
    expect(entries.map(hasSwitch)).toEqual([false, true])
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
