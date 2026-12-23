/**
 * Verknüpfungen der Interaktionen mit Feature und Ticket für Rahmen und Board (agent-driven-interactions/19, Q44),
 * ohne Oberfläche: je Interaktion ihre Verknüpfungen (automatisch über die Session, von Hand aus den App-Daten),
 * welche Interaktionen an einem Ticket oder Feature hängen, wie ein Ziel heißt und was die Auswahl „Verknüpfen …“
 * noch anbietet.
 */
import type { FrameItem } from '../../../shared/interactions/frame'
import {
  linksFeature,
  linksOf,
  linksTicket,
  sameTarget,
  type InteractionLink,
  type LinkTarget
} from '../../../shared/interactions/links'
import type { SessionId } from '../../../shared/brands'
import { sessionByAnyId, type Session } from '../../../shared/session'
import type { Feature, Ticket } from '../../../shared/workflow/model'
import { linkGroups } from '../workflow/link-ticket'

type BoardTicket = Pick<Ticket, 'path' | 'feature' | 'sessions' | 'number' | 'title'>
type BoardFeature = Pick<Feature, 'id' | 'sessions' | 'title'>

interface Board {
  tickets: readonly BoardTicket[]
  features: readonly BoardFeature[]
  /** Die Sessions der Umgebung, damit eine frühere ID der Session (`replaces`) mitzählt; ohne nur die eine. */
  sessions?: readonly Pick<Session, 'id' | 'replaces'>[] | undefined
}

/** Alle IDs der Session: die genannte, die heutige und die, die sie ersetzt. */
function idsOf(sessionId: SessionId, sessions: Board['sessions']): string[] {
  const known = sessionByAnyId([...(sessions ?? [])], sessionId)
  return [...new Set([sessionId, ...(known ? [known.id, ...(known.replaces ?? [])] : [])])]
}

/** Eine Interaktion an einem Ticket oder Feature, mit der Art, wie sie dorthin kam. */
export interface LinkedItem {
  item: FrameItem
  source: InteractionLink['source']
}

/** Die Verknüpfungen einer Interaktion. */
export const linksOfItem = (
  item: Pick<FrameItem, 'sessionId'>,
  manual: readonly LinkTarget[] | undefined,
  board: Board
): InteractionLink[] => linksOf(idsOf(item.sessionId, board.sessions), manual ?? [], board.tickets, board.features)

/** Die Interaktionen, deren Verknüpfung `hits` trifft, in der Folge der Liste. */
function linkedWhere(
  items: readonly FrameItem[],
  manual: Readonly<Record<string, readonly LinkTarget[]>>,
  board: Board,
  hits: (link: InteractionLink) => boolean
): LinkedItem[] {
  return items.flatMap((item) => {
    const hit = linksOfItem(item, manual[item.interactionId], board).find(hits)
    return hit ? [{ item, source: hit.source }] : []
  })
}

/** Die Interaktionen an einem Ticket. */
export const linkedAtTicket = (
  items: readonly FrameItem[],
  manual: Readonly<Record<string, readonly LinkTarget[]>>,
  board: Board,
  path: string
): LinkedItem[] => linkedWhere(items, manual, board, (link) => linksTicket(link, path))

/** Die Interaktionen an einem Feature: direkt oder über eines seiner Tickets. */
export const linkedAtFeature = (
  items: readonly FrameItem[],
  manual: Readonly<Record<string, readonly LinkTarget[]>>,
  board: Board,
  featureId: string
): LinkedItem[] => linkedWhere(items, manual, board, (link) => linksFeature(link, featureId, board.tickets))

/** Wie ein Ziel heißt: ein Ticket mit Feature und Nummer, ein Feature mit Titel; ein verschwundenes als Pfad. */
export function targetLabel(target: LinkTarget, board: Board): { feature: string; number?: string; title: string } {
  const featureName = (id: string) => board.features.find((feature) => feature.id === id)?.title ?? id
  if (target.kind === 'feature') return { feature: featureName(target.feature), title: featureName(target.feature) }
  const ticket = board.tickets.find((one) => one.path === target.path)
  if (!ticket) return { feature: target.path.split('/').at(-3) ?? '', title: target.path }
  return { feature: featureName(ticket.feature), number: ticket.number, title: ticket.title }
}

/**
 * Was „Verknüpfen …“ anbietet: je laufendem Feature das Feature selbst und seine offenen Tickets
 * (`linkGroups`), ohne die, mit denen die Interaktion schon verknüpft ist.
 */
export function linkChoices(
  features: readonly Feature[],
  tickets: readonly Ticket[],
  links: readonly InteractionLink[],
  query: string
) {
  const linked = (target: LinkTarget) => links.some((link) => sameTarget(link.target, target))
  return linkGroups(features, tickets, undefined, query)
    .map((group) => ({
      ...group,
      offerFeature: group.offerFeature && !linked({ kind: 'feature', feature: group.feature.id }),
      tickets: group.tickets.filter((ticket) => !linked({ kind: 'ticket', path: ticket.path }))
    }))
    .filter((group) => group.offerFeature || group.tickets.length > 0)
}
