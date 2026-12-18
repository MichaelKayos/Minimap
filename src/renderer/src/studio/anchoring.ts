/**
 * Wiedergefundene Ziele ohne Vue (design-studio/19, S3, S13): welche
 * Rückmeldungen der Seite gesucht werden, wie die Antwort zu ihnen zurückgeht,
 * welches Wort je Ziel und je Rückmeldung (Gruppe) steht und wo ein Marker
 * hingehört. Der Zustand wird je Dokument abgeleitet und nie gespeichert;
 * gespeichert wird nur eine Neuzuordnung, als neue Revision.
 */
import type { PageRect } from '../../../shared/browser-marking'
import type { NoteEntry, NoteTarget } from '../../../shared/studio/note'
import {
  anchorFactsOf,
  type AnchorFacts,
  type GroupWord,
  type TargetMatch,
  type TargetWord
} from '../../../shared/studio/reanchor'

export const targetWord = (match: TargetMatch): TargetWord =>
  match.state === 'attached' && match.hidden ? 'hidden' : match.state

const found = (word: TargetWord): boolean => word === 'attached' || word === 'hidden'
const gone = (word: TargetWord): boolean => word === 'missing' || word === 'unsupported'

export function groupWord(matches: readonly TargetMatch[]): GroupWord | undefined {
  const words = matches.map(targetWord)
  const [first] = words
  if (!first) return undefined
  if (words.every((word) => word === first)) return first
  if (words.every(found)) return 'attached'
  if (words.includes('ambiguous')) return 'ambiguous'
  if (words.every(gone)) return 'missing'
  return 'partial'
}

/** Wo die Seite steht, deren Ziele gesucht werden. */
interface SearchPlace {
  prototypeId: string | undefined
  route: string | undefined
}

/** Die Anker der Rückmeldungen dieser Seite in einer Liste, dazu je Rückmeldung, wie viele es sind. */
interface PageAnchors {
  anchors: AnchorFacts[]
  owners: { id: string; count: number }[]
}

/** Die Rückmeldungen mit Elementzielen am Prototyp und auf der Route der Seite. */
export function pageAnchors(notes: readonly NoteEntry[], place: SearchPlace): PageAnchors {
  const anchors: AnchorFacts[] = []
  const owners: PageAnchors['owners'] = []
  for (const note of notes) {
    if (note.kind !== 'editable' || !note.targets?.length) continue
    if (note.prototype !== place.prototypeId || note.route !== place.route) continue
    const group = owners.length
    anchors.push(...note.targets.map((target) => ({ ...anchorFactsOf(note, target), group })))
    owners.push({ id: note.id, count: note.targets.length })
  }
  return { anchors, owners }
}

/** Die Antwort in derselben Reihenfolge zurück an die Rückmeldungen; passt die Länge nicht, keine. */
export function matchesByNote(
  owners: PageAnchors['owners'],
  matches: readonly TargetMatch[]
): ReadonlyMap<string, TargetMatch[]> {
  const total = owners.reduce((sum, owner) => sum + owner.count, 0)
  const byNote = new Map<string, TargetMatch[]>()
  if (total !== matches.length) return byNote
  let at = 0
  for (const { id, count } of owners) {
    byNote.set(id, matches.slice(at, at + count))
    at += count
  }
  return byNote
}

/**
 * Wo der Marker einer Rückmeldung mit Zielen steht: an der Box des ersten
 * automatisch gefundenen, sichtbaren Ziels, in Dokumentkoordinaten. Vorschlag,
 * „mehrdeutig“, „Ziel fehlt“ und verborgene Ziele bekommen keinen (C05, S13).
 */
export function markerBoxes(byNote: ReadonlyMap<string, readonly TargetMatch[]>): ReadonlyMap<string, PageRect> {
  const boxes = new Map<string, PageRect>()
  for (const [id, matches] of byNote) {
    const box = matches.find((match) => targetWord(match) === 'attached')?.candidates[0]?.box
    if (box) boxes.set(id, box)
  }
  return boxes
}

/** Die Ziele mit dem neu zugeordneten an Stelle `index`; die übrigen bleiben, wie sie gespeichert sind. */
export function reassigned(targets: readonly NoteTarget[], index: number, target: NoteTarget): NoteTarget[] {
  return targets.map((item, at) => (at === index ? target : item))
}
