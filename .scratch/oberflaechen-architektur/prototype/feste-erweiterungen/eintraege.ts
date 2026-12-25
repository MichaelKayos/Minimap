/**
 * Die Zeilen, die der Plan „App-Rahmen als reine Hülle“ in Einstellungen › Erweiterungen dazubringt (Entscheidungen 8,
 * 34, 35 und 56): fünfzehn feste Kern-Erweiterungen. Die Namen sind erfunden, wo der Katalog heute keinen hat. Die Zeilen
 * der heutigen Kern-Erweiterungen kommen aus der App.
 */
import type { ExtensionEntry } from '@src/renderer/src/extensions/extension-view'

const core = (id: string, de: string, en: string): Pick<ExtensionEntry, 'id' | 'name' | 'origin' | 'parts'> => ({
  id,
  name: { de, en },
  origin: 'core',
  parts: 'main'
})

const fixed = (id: string, de: string, en: string): ExtensionEntry => ({
  ...core(id, de, en),
  state: { kind: 'fixed' },
  fixed: true
})

/** Die festen Kernbereiche als Kern-Erweiterungen; die Liste ordnet sie wie die App nach der Kennung. */
export const plannedFixed: readonly ExtensionEntry[] = [
  fixed('sessions', 'Sessions', 'Sessions'),
  fixed('terminal', 'Terminal', 'Terminal'),
  fixed('board', 'Feature Backlog', 'Feature backlog'),
  fixed('workflows', 'Workflows', 'Workflows'),
  fixed('explorer', 'Dateien', 'Files'),
  fixed('preview', 'Vorschau', 'Preview'),
  fixed('work-contexts', 'Arbeitsstände', 'Work contexts'),
  fixed('settings', 'Einstellungen', 'Settings'),
  fixed('costs', 'Kosten', 'Costs'),
  fixed('autopilot', 'Autopilot', 'Autopilot'),
  fixed('agent-access', 'Agentenzugriff', 'Agent access'),
  fixed('project-map', 'Projektkarte', 'Project map'),
  fixed('outside-import', 'Import', 'Import'),
  fixed('whiteboard', 'Whiteboard', 'Whiteboard'),
  fixed('accounts', 'Konten', 'Accounts')
]

/** Der Randfall: Die feste Erweiterung „Sessions“ ist beim Start fehlgeschlagen. */
export const withFailedSessions = (entries: readonly ExtensionEntry[]): ExtensionEntry[] =>
  entries.map((entry) => (entry.id === 'sessions' ? { ...entry, state: { kind: 'failed', reason: 'crashed' } } : entry))

/** Lastdaten: zwölf Nutzer-Erweiterungen für alle Ordner, damit die Länge der Seite sichtbar wird. */
export const manyUserEntries: readonly ExtensionEntry[] = Array.from({ length: 12 }, (_, index) => ({
  id: `beispiel-${index + 1}`,
  name: { de: `Beispiel-Erweiterung ${index + 1}`, en: `Sample extension ${index + 1}` },
  version: `1.${index}.0`,
  origin: 'user',
  state: index % 4 === 3 ? { kind: 'off' } : { kind: 'on' },
  parts: 'renderer'
}))
