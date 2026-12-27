/**
 * Die Spalte „Rückmeldungen“ ohne Vue (design-studio/15, Clickdummy C10): Filter
 * Seite/Prototyp/alle, Offen/Erledigt und Suche, Statuswörter, Marker auf dem
 * eingefrorenen Bild und das Erkennen eines von außen ersetzten eigenen Stands.
 * Die Anzeigenummer kommt aus `displayNumbers` über alle Rückmeldungen eines
 * Prototyps; Marker und Auswahl verweisen auf die ID.
 */
import type { MarkedElement, PageRect } from '../../../shared/browser-marking'
import type { NoteEntry, NoteReview, NoteTarget } from '../../../shared/studio/note'
import type { NoteDraftFields } from '../../../shared/studio/note-schema'

export type NotesScope = 'page' | 'prototype' | 'all'
export type NotesStatus = 'active' | 'done' | 'all'

export interface NotesFilter {
  scope: NotesScope
  status: NotesStatus
  query: string
}

export const defaultFilter = (): NotesFilter => ({ scope: 'page', status: 'active', query: '' })

/** Wo der aktive Tab steht: Prototyp und kanonische Route der Seite. */
interface NotesPlace {
  prototypeId?: string | undefined
  route?: string | undefined
}

const reviewOf = (note: NoteEntry): NoteReview | undefined => (note.kind === 'editable' ? note.review : undefined)

/** Offen und zur Prüfung zählen als „aktiv“; eine neuere Fassung ohne lesbaren Status auch. */
const isDone = (note: NoteEntry): boolean => reviewOf(note) === 'resolved'

/** Die Rückmeldungen, die der Filter zeigt, in der Reihenfolge der Anzeigenummern. */
export function visibleNotes(
  notes: readonly NoteEntry[],
  filter: NotesFilter,
  place: NotesPlace,
  numbers: ReadonlyMap<string, string>
): NoteEntry[] {
  const query = filter.query.trim().toLocaleLowerCase()
  return notes
    .filter((note) => inScope(note, filter.scope, place) && hasStatus(note, filter.status) && matches(note, query))
    .sort((a, b) => order(a, numbers).localeCompare(order(b, numbers)))
}

function inScope(note: NoteEntry, scope: NotesScope, place: NotesPlace): boolean {
  if (scope === 'all') return true
  return note.prototype === place.prototypeId && (scope === 'prototype' || note.route === place.route)
}

const hasStatus = (note: NoteEntry, status: NotesStatus): boolean =>
  status === 'all' || isDone(note) === (status === 'done')

const matches = (note: NoteEntry, query: string): boolean =>
  !query || (note.comment ?? '').toLocaleLowerCase().includes(query)

const order = (note: NoteEntry, numbers: ReadonlyMap<string, string>): string =>
  `${note.prototype ?? ''}:${(note.id && numbers.get(note.id)) ?? '99'}:${note.id ?? note.file}`

/** Offen gezählt für „Rückmeldungen (n)“: nicht erledigt, am Prototyp des Tabs. */
export const openCount = (notes: readonly NoteEntry[], prototypeId: string | undefined): number =>
  notes.filter((note) => note.prototype === prototypeId && !isDone(note)).length

/** Ein Marker in CSS-Pixeln der Seite (Viewport beim Einfrieren). */
interface NoteMarker {
  id: string
  no: string
  /** Weitere Rückmeldungen an derselben Stelle („+n“). */
  more: number
  x: number
  y: number
  /** „Zur Prüfung“: umrandet statt gefüllt, nie Amber (N7). */
  review: boolean
  area?: PageRect | undefined
}

/** Die gefrorene Seite: Prototyp, Route, Layoutgröße und wie weit gerollt. */
interface FrozenPlace extends NotesPlace {
  viewport: { width: number; height: number }
  scroll?: { x: number; y: number } | undefined
}

/**
 * Die Marker der offenen Rückmeldungen dieser Seite: am Bereich (gleicher
 * Viewport) oder am Ziel, in Dokumentkoordinaten minus Rollweg. Mehrere an
 * derselben Stelle: ein Marker mit der ersten Nummer und „+n“. Mit `located`
 * (design-studio/19) steht ein Elementziel nur dort, wo es auf diesem Dokument
 * wiedergefunden wurde; ohne an der gespeicherten Box des ersten Ziels.
 */
export function noteMarkers(
  notes: readonly NoteEntry[],
  numbers: ReadonlyMap<string, string>,
  page: FrozenPlace,
  located?: ReadonlyMap<string, PageRect>
): NoteMarker[] {
  // Ohne Rollweg (Debugger nicht bereit) stünde jeder Marker womöglich daneben: dann keiner.
  const scroll = page.scroll
  if (!scroll) return []
  const markers = new Map<string, NoteMarker>()
  for (const note of notes) {
    if (!markedHere(note, page, !!located)) continue
    const no = numbers.get(note.id)
    const target = located ? { role: '', name: '', box: located.get(note.id) } : note.targets?.[0]
    const place = spot(note.area, target, scroll)
    if (no && place) addMarker(markers, { id: note.id, no, more: 0, ...place, review: note.review === 'in-review' })
  }
  return [...markers.values()].filter(
    ({ x, y }) => x >= 0 && y >= 0 && x <= page.viewport.width && y <= page.viewport.height
  )
}

/**
 * Ob eine Rückmeldung auf dieser Seite einen Marker bekommt: offen, gleicher Prototyp
 * und Route. Ein Bereich bleibt an seine Aufnahmegröße gebunden; ein wiedergefundenes
 * Element (`located`) steht auch in anderem Viewport.
 */
function markedHere(
  note: NoteEntry,
  page: FrozenPlace,
  located: boolean
): note is Extract<NoteEntry, { kind: 'editable' }> {
  if (note.kind !== 'editable' || note.review === 'resolved') return false
  if (note.prototype !== page.prototypeId || note.route !== page.route) return false
  return (located && !note.area) || note.viewport.width === page.viewport.width
}

/** Mehrere an derselben Stelle: ein Marker mit der ersten Nummer und „+n“. */
function addMarker(markers: Map<string, NoteMarker>, marker: NoteMarker): void {
  const key = `${Math.round(marker.x)}:${Math.round(marker.y)}`
  const known = markers.get(key)
  if (!known) {
    markers.set(key, marker)
    return
  }
  known.more += 1
  known.review ||= marker.review
}

function spot(
  area: (PageRect & { scrollY?: number | undefined }) | undefined,
  target: NoteTarget | undefined,
  scroll: { x: number; y: number }
): { x: number; y: number; area?: PageRect } | undefined {
  if (area) {
    const top = area.y + (area.scrollY ?? 0) - scroll.y
    const rect = { x: area.x, y: top, width: area.width, height: area.height }
    return { x: rect.x, y: rect.y, area: rect }
  }
  const box = target?.box
  return box ? { x: box.x + box.width - scroll.x, y: box.y - scroll.y } : undefined
}

/** Ein Elementziel aus der Auswahl (design-studio/13) für die Datei; nie `backendNodeId` oder Stile. */
export function noteTarget({ anchor }: MarkedElement): NoteTarget {
  return {
    role: anchor.role,
    name: anchor.name,
    testId: anchor.testId,
    htmlId: anchor.htmlId,
    tag: anchor.tag,
    classes: anchor.classes.length ? anchor.classes : undefined,
    ancestors: anchor.ancestors.length ? anchor.ancestors : undefined,
    // Von außen nach innen, zuletzt das Ziel; der Anker hält die Vorfahren von innen nach außen.
    path: [...anchor.path].reverse().concat(anchor.tag).filter(Boolean).join(' > ') || undefined,
    box: anchor.box
  }
}

/** Was die App zuletzt selbst geschrieben hat, je Rückmeldung. */
export interface OwnWrite {
  version: string
  revision: number
  comment: string
  review: NoteReview
}

/**
 * Wurde der eigene Stand von außen ersetzt? Nur bei einer kleineren Revision
 * als der eigenen (Spike 07 §3.1 Punkt 6); gleiche Revision mit anderem Inhalt
 * ist mehrdeutig und gilt nur als Änderung von außen. Der eigene Stand selbst
 * (gleiche `version`) ist nie eine Änderung von außen.
 */
export function replacedFromOutside(own: OwnWrite | undefined, note: NoteEntry): boolean {
  if (!own || note.kind !== 'editable' || note.version === own.version) return false
  return note.revision < own.revision
}

/**
 * Ziel eines neuen Entwurfs aus „Kommentar hinzufügen“: Elemente mit den
 * Schlüsseln der Seite und der Route des ersten Ankers, oder ein Bereich mit
 * dem Rollweg beim Einfrieren und der Aufnahme, die lokal bleibt (S5).
 */
export function requestTarget(
  request:
    | { kind: 'elements'; targets: readonly MarkedElement[] }
    | { kind: 'area'; area: PageRect; capture: { captureId: string } },
  scrollY: number
): Pick<NoteDraftFields, 'targets' | 'pageKeys' | 'area' | 'captureId'> & { route?: string } {
  if (request.kind === 'area') return { area: { ...request.area, scrollY }, captureId: request.capture.captureId }
  const anchor = request.targets[0]?.anchor
  return {
    targets: request.targets.map(noteTarget),
    ...(anchor && { route: anchor.route }),
    ...(anchor?.keys.length && { pageKeys: anchor.keys })
  }
}
