/**
 * Der Session-Baum ohne Gruppierung (app-rahmen/73, Plan `seitenleiste.md`, Entscheidung 8;
 * Clickdummy `flatView`, `byRecency`, `sessionWhere`): alle Sessions, die der gruppierte
 * Baum zeigt, als eine Liste ohne Feature- und Ticketzeilen. Gestartete Sessions stehen
 * flach mit darin. Braucht dich vor läuft vor frei, darin die jüngste Aktivität zuerst;
 * die beendeten fassen sich am Ende zu „n beendet“ zusammen, danach „Terminals“ wie im
 * gruppierten Baum. Jede Session nennt in `where`, wo sie gruppiert hinge.
 */
import type { TreeInput, TreeNode, TreeSession, GroupTitles, SessionPlace } from './session-tree'
import { isEnded, ownerOf, parents, shownSessions, terminalsNode } from './session-tree'

/** Der Schlüssel der Zeile „n beendet“ ohne Gruppierung. */
export const FLAT_FOLD_KEY = 'fold:flat'

type SessionNode<S extends TreeSession> = Extract<TreeNode<S>, { kind: 'session' }>

/** Die Statusfolge der Liste, wie Ticket und Clickdummy sie nennen; ohne Status hinter frei. */
const FLAT_ORDER = ['needs-you', 'running', 'free'] as const

function rank(session: TreeSession): number {
  if (isEnded(session)) return FLAT_ORDER.length + 1
  const at = FLAT_ORDER.indexOf(session.status as (typeof FLAT_ORDER)[number])
  return at < 0 ? FLAT_ORDER.length : at
}

const byStatusAndRecency = (a: SessionNode<TreeSession>, b: SessionNode<TreeSession>): number =>
  rank(a.session) - rank(b.session) || b.session.lastActivity - a.session.lastActivity

/**
 * Wo eine Session gruppiert hinge: Es zählt ihre oberste sichtbare Session, wie im Baum.
 * Am Ticket Feature und Nummer, am Feature nur dieses, sonst nichts.
 */
function placeFinder<S extends TreeSession>(shown: readonly S[], input: TreeInput<S>) {
  const parentOf = parents(input.sessions)
  const visible = new Set(shown)
  const ticketOf = ownerOf(input.tickets, input.sessions)
  const featureOf = ownerOf(input.features, input.sessions)
  const titleOf = (id: string): string => input.features.find((feature) => feature.id === id)?.title || id
  const rootOf = (session: S): S => {
    const seen = new Set<S>([session])
    let root = session
    for (let up = parentOf.get(root.id); up && visible.has(up) && !seen.has(up); up = parentOf.get(up.id)) {
      seen.add(up)
      root = up
    }
    return root
  }
  return (session: S): SessionPlace | undefined => {
    const root = rootOf(session)
    const ticket = ticketOf.get(root.id)
    if (ticket) return { feature: titleOf(ticket.feature), ticket: ticket.number }
    const feature = featureOf.get(root.id)
    return feature ? { feature: titleOf(feature.id) } : undefined
  }
}

/** Die ganze Liste: Sessions, „n beendet“ und „Terminals“. */
export function flatSessionList<S extends TreeSession>(input: TreeInput<S>, titles: GroupTitles): TreeNode<S>[] {
  const shown = shownSessions(input, parents(input.sessions))
  const placeOf = placeFinder(shown, input)
  const nodes = shown
    .map((session): SessionNode<S> => ({
      kind: 'session',
      key: `s:${session.id}`,
      session,
      title: input.titleOf(session),
      children: [],
      where: placeOf(session)
    }))
    .sort(byStatusAndRecency)
  const live = nodes.filter((node) => !isEnded(node.session))
  const ended = nodes.filter((node) => isEnded(node.session))
  const folded: TreeNode<S>[] =
    input.foldEnded === false || !ended.length
      ? [...live, ...ended]
      : [...live, { kind: 'fold', key: FLAT_FOLD_KEY, children: ended }]
  return [...folded, ...(input.shells ? [terminalsNode<S>(titles.terminals, input.shells)] : [])]
}
