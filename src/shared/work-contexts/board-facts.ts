/**
 * Fakten aus dem Board für einen Arbeitsstand (M15, Ticket 62; D09, D32). Grundlage ist der Stand,
 * den das Board ohnehin liest (`WorkflowSnapshot`); es gibt keine eigene Abfrage. Gelesen werden nur
 * die verknüpften Tickets und Features des Stands:
 *
 * - Ticketstatus: je Ticket und Statuswort ein Fakt, ein neuer Status ist ein neuer Fakt.
 * - Blocker: je verknüpftem Ticket und offener Abhängigkeit (`openBlockers`, dieselbe Regel wie
 *   Board und Autopilot) ein Fakt.
 * - Featureabschluss: ein Feature (verknüpft oder das eines verknüpften Tickets) ist abgeschlossen,
 *   wenn es nicht eingestellt ist, mindestens ein Ticket erledigt ist und keines mehr offen.
 *
 * Erledigt heißt wie bei den Abhängigkeiten: geschlossen im Hauptordner (`doneInMain` für Fassungen
 * aus einem Worktree). Die CI liest `ci-facts.ts`.
 */
import { blockerLabel, isArchived, isDone, openBlockers } from '../workflow/board'
import type { Feature, Ticket, WorkflowSnapshot } from '../workflow/model'
import { factKey } from './events'
import type { WorkContextLink } from './links'
import type { FactDraft } from './native-facts'

type Board = Pick<WorkflowSnapshot, 'features' | 'tickets' | 'doneInMain'>

const trimmed = (ref: string) => ref.replace(/\/+$/, '')

function doneIn(board: Board) {
  const doneInMain = board.doneInMain ?? []
  return (ticket: Ticket): boolean =>
    ticket.worktree === undefined ? isDone(ticket) : doneInMain.includes(ticket.path)
}

const label = (ticket: Ticket) => `${ticket.feature} #${ticket.number} ${ticket.title}`.trim()

/** Abgeschlossen: nicht eingestellt, etwas erledigt und nichts mehr offen (`wontfix` und Archiv zählen nicht). */
function featureDone(feature: Feature, tickets: readonly Ticket[], done: (ticket: Ticket) => boolean): boolean {
  if (feature.sunset) return false
  const own = tickets.filter((ticket) => ticket.feature === feature.id)
  const open = own.filter((ticket) => !done(ticket) && !isArchived(ticket) && ticket.status !== 'wontfix')
  return open.length === 0 && own.some(done)
}

type Done = (ticket: Ticket) => boolean
const base = (at: number) => ({ source: 'board' as const, at })

/** Status und offene Abhängigkeiten eines verknüpften Tickets. */
function ticketFacts(contextId: string, ticket: Ticket, board: Board, done: Done, at: number): FactDraft[] {
  const status = ticket.status || 'unknown'
  const state: FactDraft = {
    ...base(at),
    key: factKey(contextId, 'ticket', ticket.path, status),
    kind: 'ticket',
    ...(done(ticket) ? { outcome: 'completed' as const } : {}),
    subject: `${label(ticket)} · ${status}`
  }
  const blockers = openBlockers(ticket, board.tickets, board.doneInMain ?? []).map((blocker): FactDraft => ({
    ...base(at),
    key: factKey(contextId, 'blocker', ticket.path, blocker.id),
    kind: 'blocker',
    subject: [`${label(ticket)} ← ${blockerLabel(blocker)}`, blocker.ticket?.title].filter(Boolean).join(' ')
  }))
  return [state, ...blockers]
}

/** Die Features eines Stands: verknüpfte und die seiner verknüpften Tickets. */
function featuresOf(links: readonly Pick<WorkContextLink, 'kind' | 'ref'>[], tickets: readonly Ticket[], board: Board) {
  const paths = links.filter((link) => link.kind === 'feature').map((link) => trimmed(link.ref))
  const homes = tickets.map((ticket) => board.features.find((feature) => feature.id === ticket.feature)?.path)
  const known = new Set([...paths, ...homes.filter((path) => path !== undefined).map(trimmed)])
  return board.features.filter((feature) => known.has(trimmed(feature.path)))
}

/** Die Fakten zu den Verknüpfungen eines Stands; Schlüssel je Stand, damit jeder einmal wirkt. */
export function boardFacts(
  contextId: string,
  links: readonly Pick<WorkContextLink, 'kind' | 'ref'>[],
  board: Board,
  at: number
): FactDraft[] {
  const done = doneIn(board)
  const refs = links.filter((link) => link.kind === 'ticket').map((link) => trimmed(link.ref))
  const tickets = board.tickets.filter((ticket) => refs.includes(ticket.path))
  const finished = featuresOf(links, tickets, board).filter((feature) => featureDone(feature, board.tickets, done))
  return [
    ...tickets.flatMap((ticket) => ticketFacts(contextId, ticket, board, done, at)),
    ...finished.map((feature): FactDraft => ({
      ...base(at),
      key: factKey(contextId, 'feature-done', feature.path),
      kind: 'feature-done',
      outcome: 'completed',
      subject: feature.title || feature.id
    }))
  ]
}
