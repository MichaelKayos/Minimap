/**
 * „Features zuordnen“ ohne Vue (workflow-board/50, Entscheidung 21): welche
 * Features zur Wahl stehen, in welchen Gruppen (zuerst „Ohne Epic“, danach je
 * anderes Epic, auch nicht eingetragene), was die Suche zeigt, wann eine
 * Gruppe offen ist, was Auf- und Zuklappen und ein Haken daran ändern und wohin
 * die Pfeiltasten führen.
 */
import { unlistedEpicIds } from '../../../shared/workflow/epics'
import type { Feature, WorkflowEpic } from '../../../shared/workflow/model'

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

/**
 * Die geöffneten Gruppen, nachdem der Nutzer eine auf- oder zugeklappt hat;
 * `undefined`, wenn das nicht zählt: Eine Suche öffnet die Gruppen von selbst,
 * und „Ohne Epic“ ist immer offen.
 */
export function toggledGroups(
  opened: ReadonlySet<string>,
  group: Pick<AssignGroup, 'epic'>,
  open: boolean,
  searching: boolean
): Set<string> | undefined {
  if (searching || !group.epic) return undefined
  const next = new Set(opened)
  if (open) next.add(group.epic)
  else next.delete(group.epic)
  return next
}

/**
 * Gewähltes und geöffnete Gruppen nach einem Haken: Gewähltes soll nach der
 * Suche sichtbar bleiben, darum bleibt seine Gruppe offen.
 */
export function afterCheck(
  state: { checked: ReadonlySet<string>; opened: ReadonlySet<string> },
  group: Pick<AssignGroup, 'epic'>,
  id: string,
  on: boolean
): { checked: Set<string>; opened: Set<string> } {
  const checked = new Set(state.checked)
  const opened = new Set(state.opened)
  if (on) checked.add(id)
  else checked.delete(id)
  if (on && group.epic) opened.add(group.epic)
  return { checked, opened }
}

/**
 * Wohin eine Pfeiltaste führt, aus der Suche (`'search'`) oder vom sichtbaren
 * Kästchen an Stelle `from`: Pfeil nach unten ins nächste (aus der Suche ins
 * erste), Pfeil nach oben ins vorige, aus dem ersten zurück in die Suche.
 * `undefined`: Die Taste gehört nicht der Liste. Hinter dem letzten Kästchen
 * ist die Stelle leer; die Taste ist trotzdem verbraucht.
 */
export function assignArrowTarget(key: string, from: number | 'search'): number | 'search' | undefined {
  if (key === 'ArrowDown') return from === 'search' ? 0 : from + 1
  if (key !== 'ArrowUp' || from === 'search') return undefined
  return from === 0 ? 'search' : from - 1
}
