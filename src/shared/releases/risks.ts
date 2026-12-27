/**
 * Die Risiken eines offenen Releases (D18, Festlegung 14): Zieldatum überschritten, blockierte Tickets und Tickets in
 * mehreren offenen Releases. Ein veröffentlichtes oder abgesagtes Release hat keine. Rein; „heute“ gibt der Aufrufer.
 */
import { isOpenWork, openBlockers, type Blocker } from '../workflow/board'
import type { Ticket } from '../workflow/model'
import { isOpenRelease, type Release } from './model'
import { countedTickets, openReleaseCounts, releaseEntries, ticketsOf, type ReleaseBoard } from './scope'

type Scoped = Pick<Release, 'status' | 'scope' | 'shipped'>

/** Das Board mit dem, was `openBlockers` braucht. */
export interface RiskBoard extends ReleaseBoard {
  /** `WorkflowSnapshot.doneInMain`. */
  readonly doneInMain: readonly string[]
}

const DAY = 86_400_000

/**
 * So viele Tage ist das Zieldatum vorbei; 0 am Tag selbst, davor und ohne Datum.
 * @param today - Der heutige Tag des Rechners als `JJJJ-MM-TT`.
 */
export function overdueDays(release: Pick<Release, 'status' | 'plannedReleaseDate'>, today: string): number {
  if (!isOpenRelease(release) || !release.plannedReleaseDate) return 0
  // Zwei Tage ohne Uhrzeit liest `Date.parse` beide als UTC: Eine Zeitumstellung dazwischen zählt nicht mit.
  return Math.max(0, (Date.parse(today) - Date.parse(release.plannedReleaseDate)) / DAY)
}

/** Die Tickets, die im Fortschritt zählen (D12); ein verworfenes ist kein Risiko. */
const riskTickets = (release: Scoped, board: ReleaseBoard): Ticket[] =>
  isOpenRelease(release) ? countedTickets(ticketsOf(releaseEntries(release, board)), board) : []

/** Ein offenes Ticket und was es blockiert, auch aus einem anderen Bereich. */
interface BlockedTicket {
  readonly ticket: Ticket
  readonly blockers: readonly Blocker[]
}

/** Die offenen Tickets, von deren `Blocked by` nicht alles erledigt ist, nach derselben Regel wie auf dem Board. */
export const blockedTickets = (release: Scoped, board: RiskBoard): BlockedTicket[] =>
  riskTickets(release, board)
    .filter(isOpenWork)
    .map((ticket) => ({ ticket, blockers: openBlockers(ticket, board.tickets, board.doneInMain) }))
    .filter(({ blockers }) => blockers.length > 0)

/** Tickets, die in gleich vielen offenen Releases stehen. */
interface SharedTickets {
  /** Mindestens 2. */
  readonly releases: number
  readonly tickets: readonly Ticket[]
}

/**
 * Die Tickets, die noch in einem anderen offenen Release stehen (D10), nach der Zahl der Releases.
 * @param all - Alle Releases, auch dieses.
 */
export function sharedTickets(
  release: Scoped,
  all: readonly Pick<Release, 'status' | 'scope'>[],
  board: ReleaseBoard
): SharedTickets[] {
  const counts = openReleaseCounts(all, board)
  const groups = new Map<number, Ticket[]>()
  for (const ticket of riskTickets(release, board)) {
    const releases = counts.get(ticket.path) ?? 0
    if (releases > 1) groups.set(releases, [...(groups.get(releases) ?? []), ticket])
  }
  return [...groups].sort(([a], [b]) => a - b).map(([releases, tickets]) => ({ releases, tickets }))
}
