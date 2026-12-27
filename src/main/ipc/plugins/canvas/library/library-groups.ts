/**
 * Gruppen und Zuordnungen eines Speicherbereichs (whiteboards/04, Spec Entscheidungen 6, 9
 * und 14): Jede Aktion ändert nur den Index des Bereichs, nie eine Datei eines Boards und nie
 * den anderen Bereich. Im Projekt teilt Git Baum und Zuordnungen; persönlich bleiben sie im
 * Profil. Die Priorisierung (`views.ts`) hängt an den IDs und bleibt beim Umbenennen und
 * Verschieben einer Gruppe. Nur ein Wechsel der Gruppe und das Auflösen ändern sie, und nur im
 * eigenen Profil (whiteboards/05): Ein Board beginnt in seiner neuen Ansicht ohne Pin und verlässt
 * Anheftung und Reihenfolge der alten; „Alle Whiteboards“ bleibt, wie es ist.
 */
import type { EntryPath } from '../../../../../shared/brands'
import type { WhiteboardGroupResult } from '../../../../../shared/contract/whiteboard-library'
import { fileProblem } from '../../../../../shared/file-problem'
import { canvasEntry } from '../../../../../shared/whiteboard/file-name'
import { readIndex, withBoard } from './index-file'
import { hasGroup, withGroupPlace, withNewGroup, withoutGroup } from './index-groups'
import type { createIndexStore, IndexWrite } from './index-store'

type IndexStore = ReturnType<typeof createIndexStore>
type Place = Parameters<IndexStore['change']>[0]

/** Wohin und wie die Gruppe heißt; ohne `parent` die oberste Ebene. */
interface GroupPlace {
  name: string
  parent?: string | undefined
}

const withId = (written: IndexWrite, id: string): WhiteboardGroupResult =>
  'ok' in written ? { ok: true, id } : written

/** Was die Gruppen an der persönlichen Priorisierung ändern; Fehler dort halten die Zuordnung nicht auf. */
interface GroupViewHooks {
  /** Das Board hat die Gruppe gewechselt; `ungrouped` steht für „Ohne Gruppe“. */
  boardMoved(place: Place, board: string, from: string, to: string): void
  /** Die Gruppe ist aufgelöst; `boards` waren ihr direkt zugeordnet und stehen jetzt ohne Gruppe. */
  groupDissolved(place: Place, group: string, boards: readonly string[]): void
}

type Raw = Record<string, unknown>

/** Die Ansicht der Gruppe eines Boards im Index: dieselbe Suche wie `withBoard`, erst ID, dann Pfad. */
function viewOfBoard(raw: Raw, board: { id: string; path: string }): string {
  const boards = readIndex(raw).boards
  const entry = boards.get(board.id) ?? [...boards.values()].find((indexed) => indexed.path === board.path)
  const group = entry?.group
  return group !== undefined && hasGroup(raw, group) ? group : 'ungrouped'
}

export function whiteboardGroups(store: IndexStore, newId: () => string, views: GroupViewHooks) {
  async function createGroup(place: Place, group: GroupPlace): Promise<WhiteboardGroupResult> {
    const id = newId()
    return withId(await store.change(place, (raw) => withNewGroup(raw, { id, ...group }), ''), id)
  }

  async function updateGroup(place: Place, id: string, group: GroupPlace): Promise<WhiteboardGroupResult> {
    return withId(await store.change(place, (raw) => withGroupPlace(raw, id, group), ''), id)
  }

  async function dissolveGroup(place: Place, id: string): Promise<WhiteboardGroupResult> {
    let boards: string[] = []
    const written = await store.change(
      place,
      (raw) => {
        boards = [...readIndex(raw).boards].filter(([, board]) => board.group === id).map(([key]) => key)
        return withoutGroup(raw, id)
      },
      ''
    )
    if ('ok' in written) views.groupDissolved(place, id, boards)
    return withId(written, id)
  }

  /** Ordnet das Board der Gruppe zu, ohne `group` keiner; eine verschwundene Gruppe weist es ab. */
  async function setBoardGroup(
    place: Place,
    board: { id: string; path: EntryPath },
    group: string | undefined
  ): Promise<WhiteboardGroupResult> {
    if (!canvasEntry(board.path)) return fileProblem('outside', board.path)
    let from: string | undefined
    const written = await store.change(
      place,
      (raw) => {
        if (group !== undefined && !hasGroup(raw, group)) return { refused: 'gone' }
        from = viewOfBoard(raw, board)
        return { index: withBoard(raw, board, { group: group ?? null }) }
      },
      board.path
    )
    const to = group ?? 'ungrouped'
    if ('ok' in written && from !== undefined && from !== to) views.boardMoved(place, board.id, from, to)
    return withId(written, board.id)
  }

  return { createGroup, updateGroup, dissolveGroup, setBoardGroup }
}
