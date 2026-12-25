/**
 * Anheften und manuelle Reihenfolge einer Ansicht (whiteboards/05, Spec Entscheidungen 3, 5, 9
 * und 12; Clickdummy `orderedBoards`, `move`): Angeheftete Boards stehen vorn, beide Abschnitte
 * in der gespeicherten Reihenfolge; Boards ohne Platz darin folgen in der Reihenfolge der
 * Bibliothek. Umordnen geht nur innerhalb eines Abschnitts.
 *
 * Gerechnet wird immer mit allen Boards der Ansicht, nicht mit dem, was die Suche übrig lässt:
 * So verliert Filtern keine Ordnung. IDs, die es im Bereich nicht mehr gibt, fallen beim
 * Schreiben weg (`known`); solange die Suche nach Boards abgeschnitten ist, bleibt jede stehen.
 */
import type { WhiteboardView } from '../../../shared/contract/whiteboard-library'

type Board = { id: string }

/** Eine Ansicht ohne Anheftung und Reihenfolge. */
export const EMPTY_VIEW: WhiteboardView = { pinned: [], order: [] }

/** Die angehefteten und die übrigen Boards, je Abschnitt geordnet. */
interface Arranged<B> {
  pinned: B[]
  rest: B[]
}

/** Ordnet die Boards einer Ansicht; die Reihenfolge der Eingabe gilt für Boards ohne Platz. */
export function arranged<B extends Board>(boards: readonly B[], view: WhiteboardView): Arranged<B> {
  const rank = new Map(view.order.map((id, index) => [id, index]))
  const pins = new Set(view.pinned)
  const sorted = boards
    .map((board, index) => ({ board, index, rank: rank.get(board.id) ?? Infinity }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ board }) => board)
  return { pinned: sorted.filter((board) => pins.has(board.id)), rest: sorted.filter((board) => !pins.has(board.id)) }
}

/** Ohne IDs, die es im Bereich nicht mehr gibt; ohne `known` (abgeschnittene Suche) bleibt jede. */
function pruned(view: WhiteboardView, known: ReadonlySet<string> | undefined): WhiteboardView {
  if (!known) return view
  return { pinned: view.pinned.filter((id) => known.has(id)), order: view.order.filter((id) => known.has(id)) }
}

/** Heftet das Board an oder löst es; die Reihenfolge bleibt. */
export function togglePin(view: WhiteboardView, id: string, known?: ReadonlySet<string>): WhiteboardView {
  const pinned = view.pinned.includes(id) ? view.pinned.filter((pin) => pin !== id) : [...view.pinned, id]
  return pruned({ pinned, order: view.order }, known)
}

/**
 * Setzt das Board `id` an den Platz von `target` (Ziehen, „Nach vorne“, „Nach hinten“). Die
 * neue Reihenfolge nennt alle Boards der Ansicht; gespeicherte IDs außerhalb der Ansicht, etwa
 * archivierte, bleiben dahinter stehen. Liegen beide nicht im selben Abschnitt, kein Ergebnis.
 */
export function moved(
  boards: readonly Board[],
  view: WhiteboardView,
  move: { id: string; target: string },
  known?: ReadonlySet<string>
): WhiteboardView | undefined {
  const { id, target } = move
  if (id === target) return undefined
  const { pinned, rest } = arranged(boards, view)
  const section = [pinned, rest].find((part) => part.some((board) => board.id === id))
  if (!section?.some((board) => board.id === target)) return undefined
  const members = [...pinned, ...rest].map((board) => board.id)
  const to = members.indexOf(target)
  members.splice(members.indexOf(id), 1)
  members.splice(to, 0, id)
  const kept = view.order.filter((other) => !members.includes(other))
  return pruned({ pinned: view.pinned, order: [...members, ...kept] }, known)
}

/** Der Nachbar im selben Abschnitt: `-1` davor („Nach vorne“), `1` dahinter. Am Rand keiner. */
export function neighbour(
  boards: readonly Board[],
  view: WhiteboardView,
  id: string,
  step: -1 | 1
): string | undefined {
  const { pinned, rest } = arranged(boards, view)
  const section = pinned.some((board) => board.id === id) ? pinned : rest
  const at = section.findIndex((board) => board.id === id)
  return at < 0 ? undefined : section[at + step]?.id
}
