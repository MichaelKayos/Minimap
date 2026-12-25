/**
 * Welche Fassung eines Tickets das Board zeigt und wohin die App schreibt, wenn
 * es aktive Worktrees gibt (worktree-management/12, Spec „Tickets und Board“).
 * Reine Funktionen; Fälle in `fixtures/workflow-worktrees/sources.json`.
 *
 * Ein Worktree enthält eine ganze Kopie des Basisordners. „Unterscheidet sich
 * vom Hauptordner“ allein sagt nicht, auf welcher Seite geändert wurde: Nach
 * jedem Schreiben im Hauptordner wiche jede alte Kopie ab. Darum spricht der
 * Worktree eines Tickets für dieses Ticket, auch solange es noch gleich ist
 * (Anzeige und Schreiben meinen dieselbe Datei); jeder Worktree für Tickets,
 * die es im Hauptordner nicht gibt; der Worktree eines Features für ein Ticket
 * seines Features nur, wenn sein Agent es dort geändert hat: Die Fassung weicht
 * vom Hauptordner ab, und die Datei ist dort geändert, nicht committet
 * (`git status` im Worktree nennt sie) oder committet (auf seinem Branch seit der
 * Abzweigung von der Basis). Eine alte Kopie aus dem Anlegen verdrängt so nie
 * die Fassung im Hauptordner.
 */
import type { WorktreeOwner, WorktreeView } from '../git/worktrees'
import { worktreeName } from '../git/worktrees'
import { compareText } from '../util/compare'
import { isDone } from './board'
import type { Ticket, WorkflowSnapshot } from './model'

/**
 * Ein Worktree, wie der Beobachter ihn dem Board meldet: dazu die Pfade, die
 * `git status` darin als geändert oder neu nennt (`changed`, ein ganz neuer
 * Ordner als `name/`), und die Tickets seines Features, die auf seinem Branch
 * seit der Abzweigung von der Basis committet sind (`committed`, nur beim
 * Worktree eines Features). Beide relativ zum Worktree mit `/`. Nicht für die Seite.
 */
export type ViewWithChanges = WorktreeView & { changed?: readonly string[]; committed?: readonly string[] }

/** Ein aktiver Worktree, wie das Board ihn braucht: Ordner, Besitzer und was darin geändert ist. */
export interface BoardWorktree {
  path: string
  owner: WorktreeOwner
  /** Nicht committet geändert oder neu, aus `git status`. */
  changed: readonly string[]
  /** Auf dem Branch seit der Abzweigung von der Basis committet, aus `git diff --name-only <basis>...<branch>`. */
  committed: readonly string[]
}

/** Was die Auswahl von einem Ticket braucht. */
type TicketKey = Pick<Ticket, 'path' | 'feature' | 'number'>

/** Die Fassung eines Tickets in einem Worktree: `differs`, ob ihr Text von dem im Hauptordner abweicht. */
interface HeldCopy {
  worktree: BoardWorktree
  differs: boolean
}

/**
 * Die Worktrees, deren Tickets zählen, in der Reihenfolge bei Gleichstand (nach
 * Name, dann Pfad). Zusammengeführte und fehlende nicht: Dann gilt wieder der
 * Hauptordner. Ohne bekannten Zustand (keine Session darin) zählt er.
 */
export function boardWorktrees(views: readonly ViewWithChanges[]): BoardWorktree[] {
  return views
    .filter(({ state }) => state?.kind !== 'merged' && state?.kind !== 'missing')
    .map(({ path, owner, changed, committed }) => ({ path, owner, changed: changed ?? [], committed: committed ?? [] }))
    .sort((a, b) => compareText(worktreeName(a.path), worktreeName(b.path)) || compareText(a.path, b.path))
}

/**
 * Hat der Agent die Datei im Worktree geändert? `git status` nennt sie, selbst
 * oder als Teil eines ganz neuen Ordners (`name/`), oder sie ist auf dem Branch committet.
 */
function changedIn({ changed, committed }: BoardWorktree, path: string): boolean {
  return (
    committed.includes(path) ||
    changed.some((listed) => listed === path || (listed.endsWith('/') && path.startsWith(listed)))
  )
}

/** Wie stark ein Worktree für ein Ticket spricht; kleiner gewinnt, `undefined`: gar nicht. */
function claim(ticket: TicketKey, inMain: boolean, { worktree, differs }: HeldCopy): number | undefined {
  const { owner } = worktree
  if (owner.kind === 'ticket' && owner.feature === ticket.feature && Number(owner.number) === Number(ticket.number))
    return 0
  const ofFeature = owner.kind === 'feature' && owner.feature === ticket.feature
  if (!inMain) return ofFeature ? 1 : 2
  // Nur, was der Agent dort geändert hat: weicht ab und ist dort geändert, committet oder nicht.
  return ofFeature && differs && changedIn(worktree, ticket.path) ? 1 : undefined
}

/**
 * Der Worktree, dessen Fassung gilt und in den die App schreibt; `undefined`:
 * der Hauptordner. `holders`: die aktiven Worktrees, in denen es die Datei gibt,
 * in der Reihenfolge von `boardWorktrees`. Unter mehreren gilt der Besitzer
 * Ticket vor Feature vor einem neuen Ticket, bei Gleichstand der erste.
 */
export function ticketSource(ticket: TicketKey, inMain: boolean, holders: readonly HeldCopy[]): string | undefined {
  let best: { path: string; rank: number } | undefined
  for (const held of holders) {
    const rank = claim(ticket, inMain, held)
    if (rank !== undefined && (best === undefined || rank < best.rank)) best = { path: held.worktree.path, rank }
  }
  return best?.path
}

/**
 * Die geltenden Tickets: die des Hauptordners an ihrer Stelle, ersetzt durch die
 * Fassung aus einem Worktree, wo `ticketSource` es sagt; danach die neuen aus
 * den Worktrees. Die Objekte bleiben dieselben.
 */
export function chooseCopies<T extends TicketKey & Pick<Ticket, 'markdown'>>(
  main: readonly T[],
  copies: readonly { worktree: BoardWorktree; tickets: readonly T[] }[]
): T[] {
  const inMain = new Map(main.map((ticket) => [ticket.path, ticket]))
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
      holders.map(({ worktree, ticket: copy }) => ({ worktree, differs: !isMain || copy.markdown !== ticket.markdown }))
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
 * Die Tickets, deren Fassung aus einem Worktree stammt und die im Hauptordner
 * erledigt sind (`WorkflowSnapshot.doneInMain`, always-on-agents Q50).
 */
function doneInMain(main: readonly Ticket[], chosen: readonly Ticket[]): string[] {
  const inMain = new Map(main.map((ticket) => [ticket.path, ticket]))
  return chosen.flatMap(({ path, worktree }) => {
    const original = worktree === undefined ? undefined : inMain.get(path)
    return original && isDone(original) ? [path] : []
  })
}

/**
 * Der Stand des Boards aus dem Hauptordner und den Worktrees: Tickets nach
 * `chooseCopies`, Features des Hauptordners und dazu die, die es nur in einem
 * Worktree gibt, und welche Fassungen aus einem Worktree im Hauptordner erledigt
 * sind (`doneInMain`). Basisordner, Problem und Unlesbares kommen aus dem
 * Hauptordner. Ohne Worktrees derselbe Stand.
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
  return { ...main, features, tickets, doneInMain: doneInMain(main.tickets, tickets) }
}
