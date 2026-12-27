/**
 * Das Modell der neuen Seite Einstellungen (app-rahmen/83, Plan `specs/einstellungen-neu.md`): Gruppen nach Thema,
 * je Gruppe ein oder mehrere Abschnitte, der gezeigte Abschnitt und das Filterfeld. Reine Logik ohne Vue-Komponenten;
 * beim Bau zieht sie nach `src/renderer/src/settings/` und ersetzt `settings-groups.ts`.
 */
import { computed, ref } from 'vue'
import type { Words } from './texte'

export const GROUPS = {
  general: ['general'],
  documents: ['documents'],
  providers: ['providers', 'connections'],
  inbox: ['inbox-messages', 'inbox-limits', 'inbox-rights', 'inbox-mcp'],
  autopilot: ['autopilot'],
  workflow: ['workflow', 'workflow-templates'],
  extensions: ['extensions']
} as const

export type GroupId = keyof typeof GROUPS
export type SectionId = (typeof GROUPS)[GroupId][number]

export const groupIds = Object.keys(GROUPS) as GroupId[]
export const sectionIds = groupIds.flatMap((group) => [...GROUPS[group]]) as SectionId[]

export const groupOf = (section: SectionId): GroupId =>
  groupIds.find((group) => (GROUPS[group] as readonly string[]).includes(section)) ?? 'general'

/** Ob die Gruppe in der Gliederung Unterpunkte hat. */
export const hasChildren = (group: GroupId): boolean => GROUPS[group].length > 1

/** Abschnitte, die als Ganzes nur für den geöffneten Ordner gelten: Die Geltung steht einmal im Kopf. */
export const folderSections: ReadonlySet<SectionId> = new Set([
  'inbox-messages',
  'inbox-limits',
  'inbox-rights',
  'inbox-mcp',
  'autopilot',
  'workflow',
  'workflow-templates'
])

/** Der Titel eines Abschnitts: Hat die Gruppe nur einen, heißt er wie sie. */
export function sectionTitle(words: Words, section: SectionId): string {
  const group = groupOf(section)
  return hasChildren(group) ? words.sections[section] : words.groups[group]
}

/**
 * Eine Einstellung für das Filterfeld: ihre Beschriftung, ihr Abschnitt und ihre Zeile (`data-setting`).
 * Die Beschriftungen kommen aus denselben Texten wie die Zeilen.
 */
export interface SettingEntry {
  label: string
  section: SectionId
  setting: string
}

/** Treffer des Filters: Beschriftung, Abschnitt oder Gruppe enthält jedes Wort der Eingabe. */
export function matches(entries: readonly SettingEntry[], words: Words, query: string): SettingEntry[] {
  const parts = query.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  if (!parts.length) return []
  return entries.filter((entry) => {
    const text = [entry.label, words.sections[entry.section], words.groups[groupOf(entry.section)]]
      .join(' ')
      .toLocaleLowerCase()
    return parts.every((part) => text.includes(part))
  })
}

/** Der Zustand der Seite im Clickdummy: gezeigter Abschnitt, Filter und die Zeile, zu der ein Treffer springt. */
const section = ref<SectionId>('general')
const query = ref('')
const target = ref<string>()

export function useSettingsDraft() {
  return {
    section,
    query,
    target,
    group: computed(() => groupOf(section.value)),
    open(next: SectionId, setting?: string): void {
      section.value = next
      target.value = setting
    }
  }
}
