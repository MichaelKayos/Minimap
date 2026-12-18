/**
 * Die Erweiterungen des Clickdummys (erweiterungen/06): erfunden, nur die eingebauten folgen Q11 und dem Nachtrag nach
 * Spike 02 (Systemmonitor, Inbox, Canvas, Worktrees schaltbar). Den Vertrag dafür gibt es noch nicht (03, 07); darum
 * kommen die Daten nicht über den falschen Transport, sondern direkt in den Entwurf.
 */
import type { ExtensionEntry, ExtensionState, SettingField } from '@src/renderer/src/extensions/extension-view'
import type { FailureReason } from '@src/shared/plugins/failure'

const on: ExtensionState = { kind: 'on' }
const off: ExtensionState = { kind: 'off' }
const failed = (reason: FailureReason): ExtensionState => ({ kind: 'failed', reason })

const core: ExtensionEntry[] = [
  { id: 'monitor', name: { en: 'System monitor', de: 'Systemmonitor' }, version: '0.9.0', origin: 'core', state: on, parts: 'main' },
  {
    id: 'inbox',
    name: { en: 'Inbox' },
    version: '0.9.0',
    origin: 'core',
    state: on,
    parts: 'main',
    settings: [
      { key: 'autopilot', label: { en: 'Deliver automatically', de: 'Automatisch zustellen' }, kind: 'boolean', value: false }
    ]
  },
  { id: 'canvas', name: { en: 'Canvas' }, version: '0.9.0', origin: 'core', state: on, parts: 'renderer' },
  { id: 'worktrees', name: { en: 'Worktrees' }, version: '0.9.0', origin: 'core', state: off, parts: 'main' }
]

const costSettings: SettingField[] = [
  {
    key: 'currency',
    label: { en: 'Currency', de: 'Währung' },
    kind: 'choice',
    value: 'eur',
    options: [
      { value: 'eur', label: { en: 'Euro' } },
      { value: 'usd', label: { en: 'US dollar', de: 'US-Dollar' } }
    ]
  },
  { key: 'budget', label: { en: 'Monthly budget', de: 'Budget im Monat' }, kind: 'number', value: 200, min: 0 },
  { key: 'perSession', label: { en: 'Show per session', de: 'Je Session zeigen' }, kind: 'boolean', value: true }
]

/** Nur Englisch: Die Beschriftungen stehen mit `lang="en"` (Q19). */
const githubSettings: SettingField[] = [
  { key: 'owner', label: { en: 'Repository owner' }, kind: 'text', value: 'minimap-team' },
  { key: 'drafts', label: { en: 'Include draft pull requests' }, kind: 'boolean', value: false }
]

const user: ExtensionEntry[] = [
  { id: 'kosten', name: { en: 'Costs', de: 'Kosten' }, version: '1.2.0', origin: 'user', state: on, parts: 'main', settings: costSettings },
  {
    id: 'github-status',
    name: { en: 'GitHub status' },
    version: '0.3.1',
    origin: 'user',
    state: { kind: 'needs', dependency: 'GitHub CLI' },
    parts: 'main',
    settings: githubSettings
  }
]

const folder: ExtensionEntry[] = [
  { id: 'team-vorlagen', name: { en: 'Team templates', de: 'Team-Vorlagen' }, version: '2.0.0', origin: 'folder', state: on, parts: 'files' },
  { id: 'release-notizen', name: { en: 'Release notes', de: 'Release-Notizen' }, version: '0.1.0', origin: 'folder', state: failed('load-failed'), parts: 'renderer' },
  { id: 'ticket-linter', name: { en: 'Ticket linter' }, version: '1.4.2', origin: 'folder', state: on, parts: 'main' }
]

/** Die Liste beim normalen Start: jedes Wort der Liste einmal, alle aus dem Ordner vertraut. */
export const normal: ExtensionEntry[] = [...core, ...user, ...folder]

const folderIds = (entries: readonly ExtensionEntry[]): string[] =>
  entries.filter((entry) => entry.origin === 'folder').map((entry) => entry.id)

/** Die genannten Erweiterungen des Ordners warten auf Vertrauen, neu oder geändert. */
const untrust = (entries: readonly ExtensionEntry[], changes: Record<string, 'new' | 'changed'>): ExtensionEntry[] =>
  entries.map((entry) => {
    const change = changes[entry.id]
    return change ? { ...entry, state: { kind: 'untrusted' }, change } : entry
  })

/** Ein Ordner, der zum ersten Mal Erweiterungen mitbringt: Alle warten, ohne Marke, denn alle sind neu. */
export const firstTrust = (entries: readonly ExtensionEntry[]): ExtensionEntry[] =>
  entries.map((entry) => (entry.origin === 'folder' ? { ...entry, state: { kind: 'untrusted' } } : entry))

/** Nach einem Pull: die erste Erweiterung des Ordners neu, die letzte geändert; die übrigen bleiben vertraut. */
export function changedTrust(entries: readonly ExtensionEntry[]): ExtensionEntry[] {
  const ids = folderIds(entries)
  const [first, last] = [ids[0], ids.at(-1)]
  return untrust(entries, { ...(first && { [first]: 'new' as const }), ...(last && { [last]: 'changed' as const }) })
}

/** Nach dem zweiten Absturz im Erweiterungs-Host (Q23): die erste Erweiterung für alle Ordner abgeschaltet. */
export function crashed(entries: readonly ExtensionEntry[]): ExtensionEntry[] {
  const victim = entries.find((entry) => entry.origin === 'user')
  return entries.map((entry) => (entry === victim ? { ...entry, state: failed('crashed') } : entry))
}

/** Abgesicherter Start: Kern läuft, nichts von Nutzern. */
export const safeMode = (entries: readonly ExtensionEntry[]): ExtensionEntry[] =>
  entries.map((entry) => (entry.origin === 'core' ? entry : { ...entry, state: { kind: 'safe-mode' } }))

/** Randfall: nur eingebaute Erweiterungen. */
export const coreOnly: ExtensionEntry[] = core

/** Randfall: jeder Grund aus der geschlossenen Menge auf einmal. */
export const allReasons: ExtensionEntry[] = [
  ...core,
  { ...user[0]!, state: failed('crashed') },
  { ...user[1]!, state: failed('incompatible-version') },
  { ...folder[0]!, state: { kind: 'needs', dependency: 'Kosten' } },
  { ...folder[1]!, state: failed('load-failed') },
  { ...folder[2]!, state: { kind: 'untrusted' } }
]

const long = 'Eine Erweiterung mit einem sehr langen Namen, der in keiner Zeile Platz findet'

/** Randfall: lange Namen, IDs und Abhängigkeiten. */
export const longNames: ExtensionEntry[] = normal.map((entry) =>
  entry.origin === 'core'
    ? entry
    : {
        ...entry,
        id: `${entry.id}-mit-einer-sehr-langen-kennung-fuer-den-test`,
        name: { en: `${long} (${entry.name.en})` },
        ...(entry.state.kind === 'needs' && { state: { kind: 'needs', dependency: long } })
      }
)

/** Lastdaten: zwölf Erweiterungen im Ordner, acht für alle Ordner. */
export const load: ExtensionEntry[] = [
  ...core,
  ...Array.from({ length: 8 }, (_, index): ExtensionEntry => ({
    id: `werkzeug-${index + 1}`,
    name: { en: `Tool ${index + 1}`, de: `Werkzeug ${index + 1}` },
    version: `1.${index}.0`,
    origin: 'user',
    state: index % 3 === 2 ? off : on,
    parts: index % 2 ? 'renderer' : 'main',
    ...(index === 0 && { settings: costSettings })
  })),
  ...Array.from({ length: 12 }, (_, index): ExtensionEntry => ({
    id: `team-${String(index + 1).padStart(2, '0')}`,
    name: { en: `Team extension ${index + 1}`, de: `Team-Erweiterung ${index + 1}` },
    version: '0.1.0',
    origin: 'folder',
    state: index === 4 ? failed('crashed') : index === 7 ? { kind: 'needs', dependency: 'Werkzeug 3' } : on,
    parts: (['files', 'renderer', 'main'] as const)[index % 3]!
  }))
]

// Was in der App der Host tut (Ticket 11); im Clickdummy nur auf der Liste. Seit 07 hier statt in `extension-view.ts`.

/** Nach „Vertrauen“: Die Erweiterungen des Ordners starten, sofern sie eingeschaltet waren. */
export const trustAll = (entries: readonly ExtensionEntry[]): ExtensionEntry[] =>
  entries.map(({ change, ...entry }) =>
    entry.state.kind === 'untrusted' ? { ...entry, state: { kind: 'on' } } : { ...entry, ...(change && { change }) }
  )

/** Nach „Vertrauen zurücknehmen“: Kein Code aus dem Ordner läuft mehr. */
export const revokeTrust = (entries: readonly ExtensionEntry[]): ExtensionEntry[] =>
  entries.map((entry) => (entry.origin === 'folder' ? { ...entry, state: { kind: 'untrusted' } } : entry))

/** Ein- oder Ausschalten; ein Fehlschlag wird beim Einschalten neu versucht und gilt erst einmal als an. */
export const setEnabled = (entries: readonly ExtensionEntry[], id: string, on: boolean): ExtensionEntry[] =>
  entries.map((entry) => (entry.id === id ? { ...entry, state: on ? { kind: 'on' } : { kind: 'off' } } : entry))
