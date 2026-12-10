/**
 * Welche Fassung eines Tickets das Board zeigt und wohin die App schreibt, wenn
 * es aktive Worktrees gibt (worktree-management/12, Spec „Tickets und Board“).
 * Reine Funktionen; Fälle in `fixtures/workflow-worktrees/sources.json`.
 *
 * Ein Worktree enthält eine ganze Kopie des Basisordners. „Unterscheidet sich
 * vom Hauptordner“ allein sagt nicht, auf welcher Seite geändert wurde: Nach
 * jedem Schreiben im Hauptordner wiche jede alte Kopie ab. Darum spricht ein
 * Worktree nur für die Tickets seines Besitzers (aus dem Branch-Namen) und für
 * Tickets, die es im Hauptordner nicht gibt. Für diese gilt seine Fassung, auch
 * solange sie noch gleich ist: Anzeige und Schreiben meinen dieselbe Datei.
 */
import type { WorktreeOwner, WorktreeView } from '../git/worktrees'
import { worktreeName } from '../git/worktrees'
import type { Ticket, WorkflowSnapshot } from './model'

/** Ein aktiver Worktree, wie das Board ihn braucht: Ordner und Besitzer. */
export interface BoardWorktree {
  path: string
  owner: WorktreeOwner
}

/** Was die Auswahl von einem Ticket braucht. */
type TicketKey = Pick<Ticket, 'path' | 'feature' | 'number'>

/** Nach Zeichen, ohne Sprache des Systems: überall dieselbe Reihenfolge. */
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/**
 * Die Worktrees, deren Tickets zählen, in der Reihenfolge bei Gleichstand (nach
 * Name, dann Pfad). Zusammengeführte und fehlende nicht: Dann gilt wieder der
 * Hauptordner. Ohne bekannten Zustand (keine Session darin) zählt er.
 */
export function boardWorktrees(views: readonly WorktreeView[]): BoardWorktree[] {
  return views
    .filter(({ state }) => state?.kind !== 'merged' && state?.kind !== 'missing')
    .map(({ path, owner }) => ({ path, owner }))
    .sort((a, b) => compare(worktreeName(a.path), worktreeName(b.path)) || compare(a.path, b.path))
}

/** Wie stark ein Worktree für ein Ticket spricht; kleiner gewinnt, `undefined`: gar nicht. */
function claim(owner: WorktreeOwner, ticket: Omit<TicketKey, 'path'>, inMain: boolean): number | undefined {
  if (owner.kind === 'ticket' && owner.feature === ticket.feature && Number(owner.number) === Number(ticket.number))
    return 0
  if (owner.kind === 'feature' && owner.feature === ticket.feature) return 1
  return inMain ? undefined : 2
}

/**
 * Der Worktree, dessen Fassung gilt und in den die App schreibt; `undefined`:
 * der Hauptordner. `holders`: die aktiven Worktrees, in denen es die Datei gibt,
 * in der Reihenfolge von `boardWorktrees`. Unter mehreren gilt der Besitzer
 * Ticket vor Feature vor einem neuen Ticket, bei Gleichstand der erste.
 */
export function ticketSource(
  ticket: Omit<TicketKey, 'path'>,
  inMain: boolean,
  holders: readonly BoardWorktree[]
): string | undefined {
  let best: { path: string; rank: number } | undefined
  for (const { path, owner } of holders) {
    const rank = claim(owner, ticket, inMain)
    if (rank !== undefined && (best === undefined || rank < best.rank)) best = { path, rank }
  }
  return best?.path
}

/**
 * Die geltenden Tickets: die des Hauptordners an ihrer Stelle, ersetzt durch die
 * Fassung aus einem Worktree, wo `ticketSource` es sagt; danach die neuen aus
 * den Worktrees. Die Objekte bleiben dieselben.
 */
export function chooseCopies<T extends TicketKey>(
  main: readonly T[],
  copies: readonly { worktree: BoardWorktree; tickets: readonly T[] }[]
): T[] {
  const inMain = new Set(main.map(({ path }) => path))
  /** Je Pfad die Worktrees mit der Datei und ihre Fassung, in der Reihenfolge der Worktrees. */
  const held = new Map<string, { worktree: BoardWorktree; ticket: T }[]>()
  const order: string[] = []
  for (const { worktree, tickets } of copies) {
    for (const ticket of tickets) {
      const holders = held.get(ticket.path)
      if (holders) holders.push({ worktree, ticket })
      else {
        held.set(ticket.path, [{ worktree, ticket }])
        if (!inMain.has(ticket.path)) order.push(ticket.path)
      }
    }
  }
  const pick = (ticket: T, isMain: boolean): T | undefined => {
    const holders = held.get(ticket.path) ?? []
    const source = ticketSource(
      ticket,
      isMain,
      holders.map(({ worktree }) => worktree)
    )
    return source === undefined ? undefined : holders.find(({ worktree }) => worktree.path === source)?.ticket
  }
  const chosen = main.map((ticket) => pick(ticket, true) ?? ticket)
  for (const path of order) {
    const first = held.get(path)![0]!.ticket
    const ticket = pick(first, false)
    if (ticket) chosen.push(ticket)
  }
  return chosen
}

/**
 * Der Stand des Boards aus dem Hauptordner und den Worktrees: Tickets nach
 * `chooseCopies`, Features des Hauptordners und dazu die, die es nur in einem
 * Worktree gibt. Basisordner, Problem und Unlesbares kommen aus dem Hauptordner.
 * Ohne Worktrees derselbe Stand.
 */
export function mergeWorktreeSnapshots(
  main: WorkflowSnapshot,
  copies: readonly { worktree: BoardWorktree; snapshot: WorkflowSnapshot }[]
): WorkflowSnapshot {
  if (copies.length === 0) return main
  const tickets = chooseCopies(
    main.tickets,
    copies.map(({ worktree, snapshot }) => ({ worktree, tickets: snapshot.tickets }))
  )
  const features = [...main.features]
  const known = new Set(features.map(({ id }) => id))
  for (const { snapshot } of copies) {
    for (const feature of snapshot.features) {
      if (known.has(feature.id)) continue
      known.add(feature.id)
      features.push(feature)
    }
  }
  return { ...main, features, tickets }
}
