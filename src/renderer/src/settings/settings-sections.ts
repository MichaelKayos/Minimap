/**
 * Das Register der Seite „Einstellungen“ (app-rahmen/84, Plan `.scratch/app-rahmen/specs/einstellungen-neu.md`,
 * Entscheidungen 3, 9, 13 und 17): Gruppen nach Thema, je Gruppe ein oder mehrere Abschnitte. Die Seite zeigt genau
 * einen Abschnitt; die Gliederung in der Seitenleiste wählt ihn, ohne sie das Auswahlfeld oben auf der Seite. Reine
 * Logik ohne Vue; welche Komponente einen Abschnitt zeigt, steht in `components/settings/SettingsSection.vue`.
 */
import type { SettingsPageMessages } from '../../../shared/i18n/de/settings-page'

/** Die Gruppen in ihrer Reihenfolge, je mit ihren Abschnitten. Erweiterungen und MCP-Server stehen nach Workflow. */
export const SETTINGS_GROUPS = {
  general: ['general'],
  documents: ['documents'],
  'environment-file': ['environment-file'],
  providers: ['providers', 'accounts', 'connections', 'calls', 'ollama'],
  inbox: ['inbox-messages', 'inbox-execution', 'inbox-communication', 'inbox-connections'],
  /** Die Aktivierung der Entscheidungen in diesem Ordner (agent-driven-interactions/10). */
  interactions: ['interactions'],
  autopilot: ['autopilot'],
  workflow: ['workflow', 'workflow-templates'],
  extensions: ['extensions'],
  'mcp-server': ['mcp-server']
} as const

export type SettingsGroupId = keyof typeof SETTINGS_GROUPS
export type SectionId = (typeof SETTINGS_GROUPS)[SettingsGroupId][number]

const groupIds = Object.keys(SETTINGS_GROUPS) as SettingsGroupId[]
export const sectionIds: readonly SectionId[] = groupIds.flatMap((group) => [...SETTINGS_GROUPS[group]])

/** Gruppen, die eine Kern-Erweiterung mitbringt: Läuft sie nicht, fehlt die Gruppe. */
const GROUP_PLUGINS: Partial<Record<SettingsGroupId, string>> = {
  inbox: 'inbox',
  interactions: 'interactions'
}

export function groupOf(section: SectionId): SettingsGroupId {
  return groupIds.find((group) => (SETTINGS_GROUPS[group] as readonly string[]).includes(section)) ?? 'general'
}

/** Ob die Gruppe in der Gliederung Unterpunkte hat. */
export const hasChildren = (group: SettingsGroupId): boolean => SETTINGS_GROUPS[group].length > 1

/** Der erste Abschnitt einer Gruppe: dorthin führt ein Klick auf die Gruppe. */
export const firstSection = (group: SettingsGroupId): SectionId => SETTINGS_GROUPS[group][0]

/** Die Gruppen, die Gliederung und Auswahlfeld zeigen; `running` sind die laufenden Kern-Erweiterungen. */
export function shownGroups(running: ReadonlySet<string>): SettingsGroupId[] {
  return groupIds.filter((group) => {
    const plugin = GROUP_PLUGINS[group]
    return plugin === undefined || running.has(plugin)
  })
}

/** Abschnitte, die als Ganzes nur für den geöffneten Ordner gelten: Die Geltung steht einmal im Kopf (Entscheidung 16). */
const FOLDER_GROUPS: ReadonlySet<SettingsGroupId> = new Set([
  'environment-file',
  'inbox',
  'interactions',
  'autopilot',
  'workflow'
])

export const isFolderSection = (section: SectionId): boolean => FOLDER_GROUPS.has(groupOf(section))

/** Der Titel eines Abschnitts: Hat die Gruppe nur einen, heißt er wie sie. */
export function sectionTitle(words: SettingsPageMessages, section: SectionId): string {
  const group = groupOf(section)
  return hasChildren(group) ? words.sections[section] : words.groups[group]
}

/** Die Gruppe über dem Titel, nur bei Unterpunkten; sonst leer. */
export function parentTitle(words: SettingsPageMessages, section: SectionId): string {
  const group = groupOf(section)
  return hasChildren(group) ? words.groups[group] : ''
}

/** Ein Eintrag des Auswahlfelds: „Gruppe › Abschnitt“, ohne Unterpunkte nur die Gruppe. */
export function pickLabel(words: SettingsPageMessages, section: SectionId): string {
  const parent = parentTitle(words, section)
  return parent ? `${parent} › ${words.sections[section]}` : words.groups[groupOf(section)]
}

/** Die Gruppen-IDs der früheren Seite, die Aufrufer von `actions.settings(group)` noch nennen. */
const LEGACY_GROUPS = { folder: 'autopilot' } as const satisfies Record<string, SectionId>

/** Wohin ein Sprung führt: ein Abschnitt oder eine Gruppen-ID der früheren Seite (app-rahmen/75). */
export type SettingsTarget = SectionId | keyof typeof LEGACY_GROUPS

export const sectionFor = (target: SettingsTarget): SectionId =>
  target in LEGACY_GROUPS ? LEGACY_GROUPS[target as keyof typeof LEGACY_GROUPS] : (target as SectionId)

/** Was über die Seitenleiste entscheidet. */
interface OutlineState {
  /** Schmales Fenster: Die Seitenleiste ist eine Schublade. */
  narrow: boolean
  /** Die Schublade ist offen. */
  drawerVisible: boolean
  /** Die Seitenleiste ist im breiten Fenster eingeklappt. */
  collapsed: boolean
  /** Fokusmodus eines Dokuments: Die Seitenleiste ist weg. */
  focusMode: boolean
}

/** Ob die Gliederung in der Seitenleiste zu sehen ist; sonst stehen Filter und Auswahlfeld oben auf der Seite. */
export function outlineVisible(state: OutlineState): boolean {
  return !state.focusMode && (state.narrow ? state.drawerVisible : !state.collapsed)
}
