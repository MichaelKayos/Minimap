/**
 * Regeln von „Mit Ticket verknüpfen“ (`LinkTicketDialog`) ohne Vue: welche
 * offenen Tickets der Dialog nach Feature gruppiert anbietet und was der
 * Filter trifft.
 */
import { isOpenWork } from '../../../../shared/workflow/board'
import type { Feature, Ticket } from '../../../../shared/workflow/model'

interface LinkGroup {
  feature: Feature
  tickets: Ticket[]
}

/** Trifft der Filter das Ticket? Nummer (mit und ohne `#`) und Titel, ohne auf Groß- und Kleinschreibung zu achten. */
export function matchesTicket(ticket: Pick<Ticket, 'number' | 'title'>, words: string): boolean {
  return !words || `#${ticket.number} ${ticket.number} ${ticket.title}`.toLowerCase().includes(words)
}

/**
 * Je Feature, das nicht eingestellt ist, seine offenen Tickets nach Nummer,
 * ohne die, die schon an der Session hängen. Der Filter trifft Ticket oder Feature.
 */
export function linkGroups(
  features: readonly Feature[],
  tickets: readonly Ticket[],
  sessionId: string,
  query: string
): LinkGroup[] {
  const words = query.trim().toLowerCase()
  return features
    .filter((feature) => !feature.sunset)
    .map((feature) => ({
      feature,
      tickets: tickets
        .filter(
          (ticket) =>
            ticket.feature === feature.id &&
            isOpenWork(ticket) &&
            !ticket.sessions.includes(sessionId) &&
            (matchesTicket(ticket, words) || feature.title.toLowerCase().includes(words))
        )
        .sort((a, b) => Number(a.number) - Number(b.number))
    }))
    .filter(({ tickets: found }) => found.length > 0)
}

/** Gibt es überhaupt ein offenes Ticket in einem Feature, das nicht eingestellt ist? Sonst steht „keine“ statt eines Filters. */
export function anyOpenTicket(
  features: readonly Pick<Feature, 'id' | 'sunset'>[],
  tickets: readonly Ticket[]
): boolean {
  return tickets.some((ticket) => isOpenWork(ticket) && !features.find(({ id }) => id === ticket.feature)?.sunset)
}

/** Das erste Ticket der ersten Gruppe: Enter im Filter nimmt es. */
export const firstLinkable = (groups: readonly LinkGroup[]): Ticket | undefined => groups[0]?.tickets[0]
