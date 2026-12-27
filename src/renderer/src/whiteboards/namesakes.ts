/**
 * Der Ordner als Unterscheidung gleichnamiger Boards: Nur wo zwei Boards eines Bereichs gleich heißen, tragen beide ihren
 * Ordner; sonst genügt der Name. Archivierte zählen nicht, denn keine Ansicht zeigt sie.
 */
import { foldedPath } from '../../../shared/whiteboard/path-match'

interface Named {
  path: string
  name: string
  archived: boolean
}

/** Ein Board und, wenn ein anderes genauso heißt, sein Ordner. */
type Placed<B> = B & { folder?: string }

/** `root` benennt den Ordner eines Boards, das direkt in der Wurzel des Bereichs liegt. */
export function withFolders<B extends Named>(boards: readonly B[], root: string): Placed<B>[] {
  const count = new Map<string, number>()
  for (const { name, archived } of boards)
    if (!archived) count.set(foldedPath(name), (count.get(foldedPath(name)) ?? 0) + 1)
  return boards.map((board) =>
    board.archived || (count.get(foldedPath(board.name)) ?? 0) < 2
      ? board
      : { ...board, folder: board.path.split('/').slice(0, -1).join('/') || root }
  )
}
