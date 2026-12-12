/**
 * Regeln von „Mit Ticket oder Feature verknüpfen“ (`LinkTicketDialog`) ohne
 * Vue: welche Features und offenen Tickets der Dialog nach Feature gruppiert
 * anbietet, was der Filter trifft und was Enter nimmt. Je Feature steht das
 * Feature selbst vor seinen Tickets (sessions/54).
 */
import { isOpenWork } from '../../../shared/workflow/board'
import type { Feature, Ticket } from '../../../shared/workflow/model'
import type { SessionId } from '../../../shared/brands'

interface LinkGroup {
  feature: Feature
  /** Das Feature selbst ist wählbar: Der Filter trifft es, und die Session hängt noch nicht daran. */
  offerFeature: boolean
  tickets: Ticket[]
}

/** Was Enter im Filter nimmt: das Feature selbst oder ein Ticket. */
type LinkChoice = { kind: 'feature'; id: string } | { kind: 'ticket'; path: string }

/** Trifft der Filter das Ticket? Nummer (mit und ohne `#`) und Titel, ohne auf Groß- und Kleinschreibung zu achten. */
export function matchesTicket(ticket: Pick<Ticket, 'number' | 'title'>, words: string): boolean {
  return !words || `#${ticket.number} ${ticket.number} ${ticket.title}`.toLowerCase().includes(words)
}

/**
 * Je Feature, das nicht eingestellt ist, das Feature selbst und seine offenen
 * Tickets nach Nummer, ohne das, was schon an der Session hängt. Trifft der
 * Filter das Feature, zeigt die Gruppe alles; sonst nur die getroffenen Tickets.
 * Eine neue Session (Dialog „Neue Session“, sessions/60) hat noch keine ID
 * (`undefined`) und hängt an nichts.
 */
export function linkGroups(
  features: readonly Feature[],
  tickets: readonly Ticket[],
  sessionId: SessionId | undefined,
  query: string
): LinkGroup[] {
  const words = query.trim().toLowerCase()
  const holds = (sessions: readonly string[]): boolean => sessionId !== undefined && sessions.includes(sessionId)
  return features
    .filter((feature) => !feature.sunset)
    .map((feature) => {
      const featureHit = feature.title.toLowerCase().includes(words)
      return {
        feature,
        offerFeature: featureHit && !holds(feature.sessions),
        tickets: tickets
          .filter(
            (ticket) =>
              ticket.feature === feature.id &&
              isOpenWork(ticket) &&
              !holds(ticket.sessions) &&
              (featureHit || matchesTicket(ticket, words))
          )
          .sort((a, b) => Number(a.number) - Number(b.number))
      }
    })
    .filter(({ offerFeature, tickets: found }) => offerFeature || found.length > 0)
}

/** Gibt es überhaupt ein Feature, das nicht eingestellt ist? Sonst steht „keines“ statt eines Filters. */
export function anyLinkable(features: readonly Pick<Feature, 'sunset'>[]): boolean {
  return features.some(({ sunset }) => !sunset)
}

/** Der erste Eintrag der ersten Gruppe: Enter im Filter nimmt ihn. */
export function firstLinkable(groups: readonly LinkGroup[]): LinkChoice | undefined {
  const group = groups[0]
  if (!group) return undefined
  if (group.offerFeature) return { kind: 'feature', id: group.feature.id }
  const ticket = group.tickets[0]
  return ticket && { kind: 'ticket', path: ticket.path }
}

/** Ein Ort, an dem eine Session hängt oder hängen soll: ein Ticket (`path`) oder ein Feature (`feature`). */
type LinkPlace = { path: string } | { feature: string }

/**
 * Wo eine Session jetzt hängt (sessions/55): jedes Ticket und Feature, das
 * eine ihrer IDs führt (heutige und frühere), Tickets zuerst.
 */
export function sessionOwners(
  ids: readonly string[],
  tickets: readonly Pick<Ticket, 'path' | 'sessions'>[],
  features: readonly Pick<Feature, 'id' | 'sessions'>[]
): LinkPlace[] {
  const holds = (sessions: readonly string[]): boolean => sessions.some((id) => ids.includes(id))
  return [
    ...tickets.filter(({ sessions }) => holds(sessions)).map(({ path }) => ({ path })),
    ...features.filter(({ sessions }) => holds(sessions)).map(({ id }) => ({ feature: id }))
  ]
}

/** Derselbe Ort? */
export function samePlace(a: LinkPlace, b: LinkPlace): boolean {
  return 'feature' in a ? 'feature' in b && a.feature === b.feature : 'path' in b && a.path === b.path
}
