/**
 * Der Reiter „Reviews“ eines Arbeitsstands (M15, Ticket 76; D49, Abstimmung `specs/m15-reviews.md`).
 * Der Arbeitsstand hält nur Verweise (Ticket 57); Prüfliste, Urteil und Prüfstand gehören dem
 * Prüffluss aus PR #68 (`board.reviewTickets`, Quittungen in `review-actions.ts`). Hier entsteht
 * die Schnittmenge: zugeordnet wird nur über den vollständigen Pfad, je Pfad einmal, nie über die
 * Nummer. Was sich nicht eindeutig auflösen lässt, bleibt unzugeordnet und zeigt keinen Inhalt.
 */
import { isDone } from '../../../shared/workflow/board'
import type { Feature, Ticket } from '../../../shared/workflow/model'
import type { LinkView } from '../../../shared/work-contexts/links'

/** Was der Reiter von einer Verknüpfung liest. */
export type ReviewLink = Pick<LinkView, 'kind' | 'ref' | 'status' | 'here'>

/** Das Urteil eines entschiedenen Tickets. */
type ReviewOutcome = 'accepted' | 'returned'

interface ReviewInput {
  links: readonly ReviewLink[]
  /** Alle Tickets des Boards dieses Fensters. */
  tickets: readonly Ticket[]
  /** Die offene Prüfliste aus PR #68, in ihrer Reihenfolge. */
  waiting: readonly Ticket[]
  features: readonly Pick<Feature, 'id' | 'path'>[]
  /** Board und Prüfspalte sind gelesen; sonst fehlt der Prüfstand. */
  available: boolean
  /** Die Quittung einer Entscheidung in diesem Fenster, bevor das Board neu gelesen ist. */
  receipt: (path: string) => 'accept' | 'return' | undefined
}

interface WorkContextReviews {
  /** `unavailable`: kein Prüfstand; `unlinked`: kein Ticketverweis; sonst `linked`. */
  state: 'unavailable' | 'unlinked' | 'linked'
  open: Ticket[]
  decided: { ticket: Ticket; outcome: ReviewOutcome }[]
  /** Verknüpft, aber weder in der Prüfliste noch entschieden. */
  other: Ticket[]
  /** Verweise ohne Ticket in dieser Arbeitskopie: nur der Pfad, kein Inhalt. */
  missing: string[]
  /** Verweise aus einer anderen Arbeitskopie ohne prüfbare Fassung. */
  unclear: string[]
  /** Offene Prüftickets verknüpfter Features, die noch nicht zugeordnet sind. */
  candidates: Ticket[]
}

const empty = (state: WorkContextReviews['state']): WorkContextReviews => ({
  state,
  open: [],
  decided: [],
  other: [],
  missing: [],
  unclear: [],
  candidates: []
})

function outcomeOf(ticket: Ticket, receipt: ReviewInput['receipt']): ReviewOutcome | undefined {
  const kind = receipt(ticket.path)
  if (kind === 'accept' || isDone(ticket)) return 'accepted'
  return kind === 'return' ? 'returned' : undefined
}

/** Ticketverweise je Pfad einmal; ein auflösbarer Verweis geht einem unklaren vor. */
function ticketRefs(links: readonly ReviewLink[]): Map<string, 'resolve' | 'missing' | 'unclear'> {
  const refs = new Map<string, 'resolve' | 'missing' | 'unclear'>()
  for (const link of links) {
    if (link.kind !== 'ticket') continue
    const kind = link.status === 'missing' ? 'missing' : !link.here && link.status === 'unknown' ? 'unclear' : 'resolve'
    if (refs.get(link.ref) !== 'resolve') refs.set(link.ref, kind)
  }
  return refs
}

type TicketRefs = ReturnType<typeof ticketRefs>

/** Verweise ohne Ticket und unklare stehen für sich; die übrigen sind aufgelöst. */
function resolveRefs(refs: TicketRefs, byPath: ReadonlyMap<string, Ticket>, result: WorkContextReviews): Set<string> {
  const resolved = new Set<string>()
  for (const [ref, kind] of refs) {
    if (kind === 'unclear') result.unclear.push(ref)
    else if (kind === 'missing' || !byPath.has(ref)) result.missing.push(ref)
    else resolved.add(ref)
  }
  return resolved
}

/** Aufgelöste Tickets außerhalb der Prüfliste: entschieden oder anders. */
function sortDecided(tickets: readonly Ticket[], receipt: ReviewInput['receipt'], result: WorkContextReviews): void {
  for (const ticket of tickets) {
    const outcome = outcomeOf(ticket, receipt)
    if (outcome) result.decided.push({ ticket, outcome })
    else result.other.push(ticket)
  }
}

/** Offene Prüftickets verknüpfter Features, die noch nicht zugeordnet sind. */
function candidatesOf(input: ReviewInput, refs: TicketRefs): Ticket[] {
  const linkedFeatures = new Set(
    input.links.filter((link) => link.kind === 'feature' && link.status !== 'missing').map((link) => link.ref)
  )
  const featureIds = new Set(input.features.filter((item) => linkedFeatures.has(item.path)).map((item) => item.id))
  return input.waiting.filter((ticket) => featureIds.has(ticket.feature) && !refs.has(ticket.path))
}

export function workContextReviews(input: ReviewInput): WorkContextReviews {
  if (!input.available) return empty('unavailable')
  const refs = ticketRefs(input.links)
  const result = empty(refs.size ? 'linked' : 'unlinked')
  const byPath = new Map<string, Ticket>(input.tickets.map((ticket) => [ticket.path, ticket]))
  const waiting = new Set<string>(input.waiting.map((ticket) => ticket.path))
  const resolved = resolveRefs(refs, byPath, result)
  result.open = input.waiting.filter((ticket) => resolved.has(ticket.path))
  const rest = [...resolved].filter((ref) => !waiting.has(ref)).flatMap((ref) => byPath.get(ref) ?? [])
  sortDecided(rest, input.receipt, result)
  result.candidates = candidatesOf(input, refs)
  return result
}
