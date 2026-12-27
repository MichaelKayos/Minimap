/**
 * Was ein Bereich neben der Datei über ein Board weiß: sein Eintrag im Index (Gruppe, Archiv, ID) und sein Platz in den
 * Ansichten. Ein neues Board, leer, aus einer Vorlage oder übertragen, beginnt ohne beides: Lag an seinem Pfad früher
 * eines, fallen dessen Reste weg (`begin`). Geht ein Board, geht alles mit (`remove`).
 *
 * Ein persönliches Board merkt sich dabei die Umgebung, aus der seine Bezüge stammen (`origin`, `index-file.ts`).
 *
 * Ein Board, das das schnelle Zeichnen anlegt, kommt hier nicht vorbei: Der Kern kennt den Index nicht.
 */
import type { AbsolutePath, EntryPath } from '../../../../../shared/brands'
import type { WhiteboardLibrary } from '../../../../../shared/contract/whiteboard-library'
import type { FileReason, Refused } from '../../../../../shared/file-problem'
import { whiteboardNameOf } from '../../../../../shared/whiteboard/file-name'
import type { WhiteboardProfile } from '../../../../ports/whiteboard-profile'
import { readIndex, withBoard, withoutBoard } from './index-file'
import { hasGroup } from './index-groups'
import type { createIndexStore } from './index-store'
import { changeViews, viewsOf } from './views'

type IndexStore = ReturnType<typeof createIndexStore>
/** Ein Bereich: das Projekt einer Umgebung oder das Profil. */
type Place = Parameters<IndexStore['change']>[0]
type LibraryBoard = WhiteboardLibrary['boards'][number]

interface EntryParts {
  stored: WhiteboardProfile
  store: IndexStore
  /** Der Index des Bereichs als Objekt, ohne zu schreiben. */
  rawIndexOf(place: Place): Promise<unknown>
}

/** Was ein neues Board mitbringt. */
interface NewEntry {
  group?: string | undefined
  /** Die Umgebung, aus der seine relativen Bezüge stammen; gilt nur für ein persönliches. */
  origin?: string | undefined
}

/** Wie die Bibliothek ein Board zu seinem Pfad führt; ohne Eintrag ist der Pfad die ID. */
export function boardLister(index: ReturnType<typeof readIndex>): (path: string) => LibraryBoard {
  const byPath = new Map([...index.boards].map(([id, board]) => [board.path, { id, board }]))
  const groups = new Set(index.groups.map((group) => group.id))
  return (path) => {
    const indexed = byPath.get(path)
    const group = indexed?.board.group
    return {
      id: indexed?.id ?? path,
      path,
      name: whiteboardNameOf(path),
      archived: indexed?.board.archived ?? false,
      ...(group !== undefined && groups.has(group) ? { group } : {})
    }
  }
}

const environmentOf = (place: Place): AbsolutePath | undefined =>
  place.scope === 'project' ? place.environment : undefined

/** Die IDs der Einträge zum Board: unter seiner ID oder mit seinem Pfad. */
const idsOf = (raw: unknown, { id, path }: { id: string; path: string }): string[] =>
  [...readIndex(raw).boards].filter(([key, board]) => key === id || board.path === path).map(([key]) => key)

export function boardEntries({ stored, store, rawIndexOf }: EntryParts) {
  /** Nimmt die IDs aus jeder Ansicht des Bereichs: keine Anheftung, kein Platz in einer Reihenfolge. */
  function forgetEverywhere(place: Place, gone: ReadonlySet<string>): void {
    const views = viewsOf(stored.views, place.scope, environmentOf(place))
    const listed = Object.values(views).some((view) => [...view.pinned, ...view.order].some((id) => gone.has(id)))
    if (!listed) return
    const without = (ids: readonly string[]) => ids.filter((id) => !gone.has(id))
    changeViews(stored.views, place, (current) =>
      Object.fromEntries(
        Object.entries(current).map(([name, view]) => [
          name,
          { pinned: without(view.pinned), order: without(view.order) }
        ])
      )
    )
  }

  /** Nimmt den Eintrag des Boards aus dem Index und das Board aus den Ansichten. */
  async function remove(place: Place, board: { id: string; path: EntryPath }): Promise<void> {
    const ids = idsOf(await rawIndexOf(place), board)
    if (ids.length > 0) await store.change(place, (raw) => ({ index: withoutBoard(raw, board) }), board.path)
    forgetEverywhere(place, new Set([...ids, board.id, board.path]))
  }

  /**
   * Trägt ein eben angelegtes Board ein: Reste unter seinem Pfad fallen weg, Gruppe und Herkunft kommen dazu. Ohne
   * all das bleibt der Index, wie er ist. Scheitert es, bleiben auch die Ansichten. Ist nur die Herkunft nicht zu
   * schreiben, gilt sie als unbekannt, und das Board steht trotzdem da.
   */
  async function begin(
    place: Place,
    path: EntryPath,
    { group, origin }: NewEntry = {}
  ): Promise<Refused<FileReason | 'gone'> | undefined> {
    const board = { id: path, path }
    const ids = idsOf(await rawIndexOf(place), board)
    const patch = {
      ...(group !== undefined && { group }),
      ...(place.scope === 'personal' && origin !== undefined && { origin })
    }
    const fresh = Object.keys(patch).length > 0
    if (fresh || ids.length > 0) {
      const written = await store.change(
        place,
        (raw) => {
          if (group !== undefined && !hasGroup(raw, group)) return { refused: 'gone' }
          const clean = withoutBoard(raw, board)
          return { index: fresh ? withBoard(clean, board, patch) : clean }
        },
        path
      )
      const needed = group !== undefined || ids.length > 0
      if ('refused' in written) return { reason: written.refused === 'gone' ? 'gone' : 'failed' }
      if ('reason' in written && needed) return { reason: written.reason }
    }
    forgetEverywhere(place, new Set([...ids, path]))
    return undefined
  }

  /** Ein eben angelegtes Board, wie die Bibliothek es führt: Ließ sich der Index nicht ändern, mit den Resten darin. */
  async function begun(place: Place, path: EntryPath, origin?: string): Promise<LibraryBoard> {
    await begin(place, path, { origin })
    return boardLister(readIndex(await rawIndexOf(place)))(path)
  }

  return { begin, begun, remove }
}
