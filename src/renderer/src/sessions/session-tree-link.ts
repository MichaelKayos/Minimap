/**
 * Verknüpfen durch Ziehen im Session-Baum (sessions/51): welche Session sich
 * ziehen lässt und welche Zeile sie aufnimmt. Nur Sessions, die noch an
 * nichts hängen (oberste unter „Ohne Ticket“ oder „In anderer App“, auch in
 * „n beendet“), auf die Überschrift eines Features oder die Zeile eines
 * Tickets. Lösen und Umhängen gibt es nicht.
 */
import { HOSTED_KEY, LOOSE_KEY, type TreeNode, type TreeRow, type TreeSession } from './session-tree'

/** Wohin eine gezogene Session kommt. */
export type LinkTarget = { kind: 'ticket'; path: string } | { kind: 'feature'; id: string }

const UNLINKED_PARENTS = new Set([LOOSE_KEY, HOSTED_KEY, `fold:${LOOSE_KEY}`, `fold:${HOSTED_KEY}`])

/** Lässt sich die Session dieser Zeile mit einem Ticket oder Feature verknüpfen? */
export function linkableRow(row: Pick<TreeRow, 'node' | 'parentKey'>): boolean {
  return row.node.kind === 'session' && row.parentKey !== undefined && UNLINKED_PARENTS.has(row.parentKey)
}

/** Nimmt diese Zeile eine gezogene Session auf, und wohin kommt sie dann? */
export function linkTargetOf<S extends TreeSession>(node: TreeNode<S>): LinkTarget | undefined {
  if (node.kind === 'ticket') return { kind: 'ticket', path: node.ticket.path }
  if (node.kind === 'feature' && node.feature) return { kind: 'feature', id: node.feature }
  return undefined
}
