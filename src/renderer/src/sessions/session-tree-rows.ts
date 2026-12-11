/**
 * Was `SessionTree.vue` über eine Zeile des Baums entscheidet, ohne Vue: womit
 * sie beginnt (Tippen zum Springen) und wie Zustände an ihrem Schlüssel
 * mitziehen, wenn eine Session eine neue ID bekommt (`renamedKeys`).
 */
import type { TreeNode } from './session-tree'

/** Womit eine Zeile sichtbar beginnt; bei Tickets auch Nummer und Titel allein. `foldLabel` nennt „n beendet“. */
export function rowStarts(node: TreeNode, foldLabel: (count: number) => string): string[] {
  if (node.kind === 'ticket') return [node.featureTitle ?? '', node.ticket.number, node.ticket.title].filter(Boolean)
  if (node.kind === 'fold') return [foldLabel(node.children.length)]
  return [node.title]
}

/** Ein Schlüssel nach dem Umbenennen; ohne Schlüssel keiner. */
export function movedKey(key: string | undefined, renamed: ReadonlyMap<string, string>): string | undefined {
  return key && (renamed.get(key) ?? key)
}

/** Die ID einer Session nach dem Umbenennen, über den Schlüssel ihrer Zeile (`s:<ID>`). */
export function movedSessionId(id: string | undefined, renamed: ReadonlyMap<string, string>): string | undefined {
  return id && (renamed.get(`s:${id}`)?.slice(2) ?? id)
}

/** Ein Zustand an einer Zeile (offenes Menü, Tooltip) nach dem Umbenennen. */
export function withMovedKey<T extends { key: string }>(
  item: T | undefined,
  renamed: ReadonlyMap<string, string>
): T | undefined {
  return item && { ...item, key: renamed.get(item.key) ?? item.key }
}
