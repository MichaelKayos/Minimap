/**
 * Was `SessionTree.vue` über eine Zeile des Baums entscheidet, ohne Vue: womit
 * sie beginnt (Tippen zum Springen), wie Zustände an ihrem Schlüssel
 * mitziehen, wenn eine Session eine neue ID bekommt (`renamedKeys`), was Enter
 * und Klick öffnen und was die Zeile beschreibt (`use-session-tree-open.ts`).
 */
import type { Session } from '../../../shared/session'
import { canOpen } from './session-facts'
import type { TreeNode, TreeSession } from './session-tree'

/** Womit eine Zeile sichtbar beginnt; bei Tickets auch Nummer und Titel allein. `foldLabel` nennt „n beendet“. */
export function rowStarts(node: TreeNode, foldLabel: (count: number) => string): string[] {
  if (node.kind === 'ticket') return [node.featureTitle ?? '', node.ticket.number, node.ticket.title].filter(Boolean)
  if (node.kind === 'fold') return [foldLabel(node.children.length)]
  return [node.title]
}

/**
 * Die Zeile mit dem wandernden Tabindex (infrastructure/27, aus `use-session-tree-focus.ts`): die zuletzt
 * fokussierte, sonst die der aktuellen Session (`currentKey`), sonst die erste.
 */
export function activeRowKey(
  keys: readonly string[],
  focusKey: string | undefined,
  currentKey: string | undefined
): string | undefined {
  if (focusKey && keys.includes(focusKey)) return focusKey
  if (currentKey && keys.includes(currentKey)) return currentKey
  return keys[0]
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

/** Was Enter oder ein Klick auf einer Zeile öffnet: die Session, das Terminal oder nur das Auf- und Zuklappen. */
type RowOpen<S extends TreeSession> =
  | { kind: 'session'; session: S }
  | { kind: 'shell'; id: string }
  | { kind: 'toggle' }

/**
 * Eine Session geht im Vollbild auf, ein Terminal in der Detailansicht, Überschriften klappen.
 * Der Pfeil einer Session (`onChevron`, nur beim Klick) klappt nur.
 */
export function rowOpenAction<S extends TreeSession>(node: TreeNode<S>, onChevron: boolean): RowOpen<S> {
  if (node.kind === 'session' && !onChevron) return { kind: 'session', session: node.session }
  if (node.kind === 'shell') return { kind: 'shell', id: node.shell.id }
  return { kind: 'toggle' }
}

/** Ist die Session weg oder lässt sie sich inzwischen öffnen, gilt ihr Fehler nicht mehr. */
export function failureStale(failedId: string | undefined, sessions: readonly Session[] | undefined): boolean {
  if (!failedId) return false
  const failed = sessions?.find(({ id }) => id === failedId)
  return !failed || canOpen(failed)
}

/** Was die Zeile beschreibt (`aria-describedby`): ihr Tooltip und, wenn sie nicht aufging, der Grund. */
export function describedByIds(tipShown: boolean, failedHere: boolean): string | undefined {
  const ids = [tipShown && 'session-tree-tip', failedHere && 'session-tree-error'].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
}
