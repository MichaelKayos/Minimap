/**
 * „Features zuordnen“ ohne Vue (workflow-board/50, Entscheidung 21): welche
 * Features zur Wahl stehen, in welchen Gruppen (zuerst „Ohne Epic“, danach je
 * anderes Epic, auch nicht eingetragene), was die Suche zeigt und wann eine
 * Gruppe offen ist.
 */
import { unlistedEpicIds } from '../../../../shared/workflow/epics'
import type { Feature, WorkflowEpic } from '../../../../shared/workflow/model'

/** Eine Gruppe der Liste: `epic` leer für „Ohne Epic“, sonst die ID des Epics, aus dem die Features kommen. */
export interface AssignGroup {
  epic: string
  title: string
  features: Feature[]
}

const byTitle = (a: Feature, b: Feature): number => a.title.localeCompare(b.title)

/**
 * Die Gruppen für ein Ziel-Epic: Features ohne Epic zuerst, danach je anderes
 * Epic (eingetragene in ihrer Reihenfolge, dann nicht eingetragene
 * alphabetisch), nur mit Features; die des Ziels stehen nicht darin. Innerhalb
 * einer Gruppe nach Titel.
 */
export function assignGroups(
  features: readonly Feature[],
  epics: readonly WorkflowEpic[],
  target: string,
  looseTitle: string
): AssignGroup[] {
  const groups: AssignGroup[] = [
    { epic: '', title: looseTitle, features: features.filter((one) => !one.epic).sort(byTitle) }
  ]
  const known = [
    ...epics.map(({ id, title }) => ({ id, title })),
    ...unlistedEpicIds(features, epics).map((id) => ({ id, title: id }))
  ]
  for (const { id, title } of known) {
    if (id !== target)
      groups.push({ epic: id, title, features: features.filter((one) => one.epic === id).sort(byTitle) })
  }
  return groups.filter((group) => group.features.length)
}

/** Passt das Feature zur Suche? Titel, Ordner und der Name des Epics zählen (ohne Groß- und Kleinschreibung). */
export function matchesAssign(
  feature: Pick<Feature, 'title' | 'id' | 'epic'>,
  epicTitle: string,
  query: string
): boolean {
  const wanted = query.trim().toLocaleLowerCase()
  return (
    !wanted ||
    [feature.title, feature.id, feature.epic ? epicTitle : ''].some((text) => text.toLocaleLowerCase().includes(wanted))
  )
}

/** Die Zeilen einer Gruppe bei dieser Suche: Treffer und, was gewählt ist, auch wenn es nicht passt. */
export function shownInGroup(group: AssignGroup, query: string, checked: ReadonlySet<string>): Feature[] {
  return group.features.filter((feature) => checked.has(feature.id) || matchesAssign(feature, group.title, query))
}

/**
 * Ist die Gruppe offen? „Ohne Epic“ immer; ohne Features ohne Epic sind alle
 * offen; eine Suche öffnet die Gruppen mit Treffern; sonst nur, was der
 * Nutzer geöffnet hat.
 */
export function groupOpen(
  group: AssignGroup,
  others: { hasLoose: boolean; searching: boolean; opened: ReadonlySet<string> }
): boolean {
  return !group.epic || !others.hasLoose || others.searching || others.opened.has(group.epic)
}
