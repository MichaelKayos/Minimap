/**
 * Welche Abschnitte des Feature Backlogs eingeklappt sind (workflow-board/49,
 * Entscheidung 5): je Umgebung gemerkt, im Speicher des Fensters wie der Reiter
 * der Seitenleiste (`SidePanel.vue`), über einen Neustart hinweg.
 */

export type BacklogSection = 'epics' | 'loose'

const KEY = 'minimap.backlog.collapsed'

type Store = Pick<Storage, 'getItem' | 'setItem'>

function stored(storage: Store | undefined): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(KEY) ?? '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** Die eingeklappten Abschnitte einer Umgebung; ohne Wahl ist alles offen. */
export function collapsedSections(environment: string | undefined, storage: Store | undefined): BacklogSection[] {
  const list = environment ? stored(storage)[environment] : undefined
  return Array.isArray(list) ? list.filter((one): one is BacklogSection => one === 'epics' || one === 'loose') : []
}

/** Merkt die eingeklappten Abschnitte einer Umgebung; scheitert das Speichern, gilt die Wahl bis zum Schließen. */
export function rememberCollapsed(environment: string | undefined, sections: readonly BacklogSection[], storage: Store | undefined): void {
  if (!environment) return
  try {
    storage?.setItem(KEY, JSON.stringify({ ...stored(storage), [environment]: sections }))
  } catch {
    // Dann gilt der Zustand nur bis zum Schließen.
  }
}

/** Der Abschnitt klappt zu, war er offen, und auf, war er zu. */
export function toggled(sections: readonly BacklogSection[], section: BacklogSection): BacklogSection[] {
  return sections.includes(section) ? sections.filter((one) => one !== section) : [...sections, section]
}
