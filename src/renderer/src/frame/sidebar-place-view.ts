/**
 * Was `SidebarPlaceList.vue` je Abschnitt und Zeile bindet (app-rahmen/70 und 71): Ids,
 * Klassen und ARIA-Werte, ausgerechnet statt im Template verzweigt. Die Liste ist ein
 * Tabstopp; welcher Eintrag ihn trägt, sagt `activeKey`.
 */
import type { SideListGroup, SideListRow } from './sidebar-lists'

/** Was die Liste um ihre Zeilen weiß. */
export interface PlaceListFrame {
  /** Die Id der Liste (`useId`), Vorsilbe der Überschriften. */
  id: string
  /** Name einer Liste ohne Überschrift. */
  label: string
  /** Zuletzt fokussierter Eintrag. */
  focusedKey: string | undefined
  /** Was `aria-current` am offenen Eintrag sagt (app-rahmen/75). */
  currentToken: 'true' | 'location' | undefined
}

interface PlaceRowView {
  key: string
  title: string
  icon: SideListRow['icon']
  meta: string | undefined
  metaClass: string | undefined
  /** Der Pfeil eines Zweigs; ohne Zweig keiner. */
  toggle: { expanded: boolean; label: string | undefined } | undefined
  attrs: {
    class: { current: boolean }
    style: { '--depth': number } | undefined
    tabindex: 0 | -1
    'data-key': string
    'aria-label': string
    'aria-current': 'true' | 'location' | undefined
  }
}

interface PlaceGroupView {
  key: string
  heading: { text: string; id: string; class: string | undefined } | undefined
  action: { label: string } | undefined
  empty: string | undefined
  /** Feste Höhe in Zeilen mit eigenem Rollen; ohne wächst der Abschnitt mit. */
  fixedRows: number | undefined
  list: { 'aria-label': string | undefined; 'aria-labelledby': string | undefined }
  rows: PlaceRowView[]
}

const toneClass = (tone: string | undefined): string | undefined => (tone ? `status-${tone}` : undefined)

/** Vorleser hören Titel und Wort, statt einer bloßen Zahl das gesprochene Wort. */
export const spokenRow = (row: SideListRow): string =>
  [row.title, row.spokenMeta ?? row.meta].filter(Boolean).join(', ')

/** Die eine Tab-Stelle: zuletzt fokussiert, sonst der offene Eintrag, sonst der erste. */
export function activeRowKey(rows: readonly SideListRow[], focusedKey: string | undefined): string | undefined {
  const keys = rows.map(({ key }) => key)
  const current = rows.find((row) => row.current)?.key
  return [focusedKey, current].find((key) => key !== undefined && keys.includes(key)) ?? keys[0]
}

function rowView(row: SideListRow, active: string | undefined, frame: PlaceListFrame): PlaceRowView {
  return {
    key: row.key,
    title: row.title,
    icon: row.icon,
    meta: row.meta,
    metaClass: toneClass(row.tone),
    toggle: row.expanded === undefined ? undefined : { expanded: row.expanded, label: row.toggleLabel },
    attrs: {
      class: { current: row.current === true },
      style: row.depth ? { '--depth': row.depth } : undefined,
      tabindex: row.key === active ? 0 : -1,
      'data-key': row.key,
      'aria-label': spokenRow(row),
      'aria-current': row.current ? (frame.currentToken ?? 'true') : undefined
    }
  }
}

function groupView(group: SideListGroup, active: string | undefined, frame: PlaceListFrame): PlaceGroupView {
  const headingId = `${frame.id}-${group.key}`
  return {
    key: group.key,
    heading: group.heading ? { text: group.heading, id: headingId, class: toneClass(group.tone) } : undefined,
    action: group.action,
    empty: group.rows.length ? undefined : group.empty,
    fixedRows: group.fixedRows,
    list: group.heading
      ? { 'aria-label': undefined, 'aria-labelledby': headingId }
      : { 'aria-label': frame.label, 'aria-labelledby': undefined },
    rows: group.rows.map((row) => rowView(row, active, frame))
  }
}

/**
 * Die Abschnitte zum Zeichnen; ohne `groups` einer ohne Überschrift, benannt nach `label`.
 * Ohne eine Zeile leer: Dann steht das Wort für die leere Liste.
 */
export function placeListView(
  source: { rows?: readonly SideListRow[] | undefined; groups?: readonly SideListGroup[] | undefined },
  frame: PlaceListFrame
): PlaceGroupView[] {
  const groups = source.groups ?? [{ key: 'all', rows: [...(source.rows ?? [])] }]
  const rows = groups.flatMap((group) => group.rows)
  if (!rows.length) return []
  const active = activeRowKey(rows, frame.focusedKey)
  return groups.map((group) => groupView(group, active, frame))
}
