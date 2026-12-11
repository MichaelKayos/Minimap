/**
 * Was im Session-Baum geschieht (sessions/42): der dringendste Status unter einem
 * Knoten, die Zahlen je Status und ihre Wörter. Daraus entstehen der Punkt einer
 * eingeklappten Zeile, die Reihenfolge je Ebene, der Name für Vorleser und der Tooltip.
 */
import type { Messages } from '../../../shared/i18n'
import { sessionRank, sessionStatuses, type SessionStatus } from '../../../shared/session'
import type { TreeNode } from './session-tree'

/**
 * Was eine eingeklappte Überschrift als Punkt zeigt: den dringendsten Status unter
 * ihr, solange dort eine Session nicht beendet ist. Beendete zeigen keinen.
 */
export type GroupActivity = Exclude<SessionStatus, 'ended'>

/**
 * Die Reihenfolge im Baum und für zusammengefasste Punkte: wie überall der Rang
 * aus `sessionRank` (braucht dich, frei, läuft), ohne *beendet*.
 */
const ACTIVITY_ORDER: readonly GroupActivity[] = sessionStatuses
  .filter((status): status is GroupActivity => status !== 'ended')
  .sort((a, b) => sessionRank[a] - sessionRank[b])

/** Der Rang eines Knotens samt Nachkommen: kleiner heißt dringender, Beendete zuletzt. */
export function activityRank(node: TreeNode): number {
  const activity = activityIn([node])
  return activity ? ACTIVITY_ORDER.indexOf(activity) : ACTIVITY_ORDER.length
}

/** Gibt es darunter eine Session mit diesem Status, auch eingeklappt? */
function hasStatus(nodes: readonly TreeNode[], status: GroupActivity): boolean {
  return nodes.some(
    (node) => (node.kind === 'session' && node.session.status === status) || hasStatus(node.children, status)
  )
}

/** Wie viele Sessions unter einem Knoten diesen Status haben, er selbst eingeschlossen. */
function countStatus(node: TreeNode, status: SessionStatus): number {
  const own = node.kind === 'session' && node.session.status === status ? 1 : 0
  return own + node.children.reduce((sum: number, child: TreeNode) => sum + countStatus(child, status), 0)
}

/** Je Status unter einer Überschrift seine Zahl, in der Reihenfolge des Baums; ohne die, die fehlen. */
export function groupActivityCounts(node: TreeNode): { status: GroupActivity; count: number }[] {
  return ACTIVITY_ORDER.map((status) => ({ status, count: countStatus(node, status) })).filter(({ count }) => count)
}

/** Wie `groupActivityCounts`, aber nur für die Nachkommen, ohne den Knoten selbst. */
export function descendantActivityCounts(node: TreeNode): { status: GroupActivity; count: number }[] {
  return ACTIVITY_ORDER.map((status) => ({
    status,
    count: node.children.reduce((sum: number, child: TreeNode) => sum + countStatus(child, status), 0)
  })).filter(({ count }) => count)
}

/**
 * Was eine eingeklappte Session mit Kindern als Punkt zeigt: das Dringendste samt
 * Nachkommen, damit ein verstecktes Kind, das dich braucht, nicht unsichtbar wird.
 */
export function collapsedSessionActivity(node: TreeNode): GroupActivity | undefined {
  return activityIn([node])
}

/** Zahlen je Status als Wörter: „1 braucht dich“, „2 laufen“. */
export function activityWords(
  counts: readonly { status: GroupActivity; count: number }[],
  text: Pick<Messages, 'status'>
): string[] {
  return counts.map(({ status, count }) => `${count} ${text.status.sessionCount[status](count)}`)
}

/** Die Wörter zum Punkt einer Überschrift: „1 braucht dich“, „1 frei“, „2 laufen“; leer, wenn nichts geschieht. */
export function groupActivityWords(node: TreeNode, text: Pick<Messages, 'status'>): string[] {
  return activityWords(groupActivityCounts(node), text)
}

/** Der Punkt einer Überschrift: *braucht dich* vor *läuft* vor *frei*, sonst keiner. */
export function activityIn(nodes: readonly TreeNode[]): GroupActivity | undefined {
  return ACTIVITY_ORDER.find((status) => hasStatus(nodes, status))
}
