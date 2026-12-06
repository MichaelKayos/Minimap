/** Regeln des Boards: Spalte, Blockaden, Zähler und was mit einem Ticket geht. */
import type { Feature, Ticket, WorkflowConfig } from './model'

export const isClosed = (ticket: Pick<Ticket, 'status'>): boolean => ticket.status === 'resolved'

/**
 * Die Spalte eines Tickets. `resolved` hat Vorrang, dann `stage`, wenn es die
 * Spalte gibt, dann die Zuordnung des Tracker-Status, sonst die Auffangspalte.
 */
export function columnOf(ticket: Pick<Ticket, 'status' | 'stage'>, config: WorkflowConfig): string {
  if (isClosed(ticket)) return config.mapping.resolved
  const known = config.columns.some(({ id }) => id === ticket.stage)
  if (known && ticket.stage !== config.mapping.resolved) return ticket.stage
  const mapped = (config.mapping as Record<string, string | undefined>)[ticket.status]
  return mapped && config.columns.some(({ id }) => id === mapped) ? mapped : config.fallback
}

/** Stammt `stage` aus dem Frontmatter, oder folgt die Spalte dem Tracker-Status? */
export function columnFromStage(ticket: Pick<Ticket, 'status' | 'stage'>, config: WorkflowConfig): boolean {
  return !isClosed(ticket) && !!ticket.stage && ticket.stage !== config.mapping.resolved &&
    config.columns.some(({ id }) => id === ticket.stage)
}

export interface Blocker {
  number: string
  /** Fehlt, wenn es kein Ticket mit der Nummer im Feature gibt. */
  ticket?: Ticket | undefined
}

/** Die offenen oder fehlenden Abhängigkeiten im selben Feature. */
export function openBlockers(ticket: Ticket, tickets: readonly Ticket[]): Blocker[] {
  return ticket.blockedBy
    .map((number) => ({
      number,
      ticket: tickets.find((other) => other.feature === ticket.feature && other.number === number && other.path !== ticket.path)
    }))
    .filter(({ ticket: blocker }) => !blocker || !isClosed(blocker))
}

export interface TicketCounts {
  /** Alle nicht geschlossenen, auch die blockierten. */
  open: number
  blocked: number
  closed: number
}

export function countTickets(tickets: readonly Ticket[], all: readonly Ticket[] = tickets): TicketCounts {
  let closed = 0
  let blocked = 0
  for (const ticket of tickets) {
    if (isClosed(ticket)) closed++
    else if (openBlockers(ticket, all).length) blocked++
  }
  return { open: tickets.length - closed, blocked, closed }
}

/** Ein Ticket darf in diese Spalte: nicht geschlossen, nicht in die geschlossene Spalte. */
export function canMove(ticket: Ticket, target: string, config: WorkflowConfig): boolean {
  return !isClosed(ticket) && target !== config.mapping.resolved && config.columns.some(({ id }) => id === target)
}

/** Schließen geht, wenn alle Kriterien geprüft und alle Abhängigkeiten aufgelöst sind. */
export function closeRefusal(ticket: Ticket, tickets: readonly Ticket[]): 'closed' | 'criteria' | 'blocked' | undefined {
  if (isClosed(ticket)) return 'closed'
  if (!ticket.criteria.length || ticket.criteria.some(({ checked }) => !checked)) return 'criteria'
  if (openBlockers(ticket, tickets).length) return 'blocked'
  return undefined
}

/** Eine Session lässt sich starten, solange das Ticket offen und nicht blockiert ist. */
export function canStartSession(ticket: Ticket, tickets: readonly Ticket[]): boolean {
  return !isClosed(ticket) && ticket.status !== 'wontfix' && !openBlockers(ticket, tickets).length
}

/** Für die Suche: Nummer, Titel, Beschreibung, Status, Typ und Referenzen. */
export function matchesQuery(ticket: Ticket, query: string, typeName: string): boolean {
  const wanted = query.trim().toLocaleLowerCase()
  if (!wanted) return true
  return [`#${ticket.number}`, ticket.title, ticket.description, ticket.status, typeName, ...ticket.references]
    .join(' ')
    .toLocaleLowerCase()
    .includes(wanted)
}

/** Ob ein Feature zur Suche passt: Name, Ordner, Pfad oder Beschreibung. */
export function matchesFeature(feature: Feature, query: string): boolean {
  const wanted = query.trim().toLocaleLowerCase()
  if (!wanted) return true
  return [feature.title, feature.id, feature.path, feature.description]
    .join(' ')
    .toLocaleLowerCase()
    .includes(wanted)
}

/** Das Ticket, mit dem eine Session verknüpft ist. */
export function ticketOfSession(tickets: readonly Ticket[], sessionId: string): Ticket | undefined {
  return tickets.find(({ sessions }) => sessions.includes(sessionId))
}

/** Die nächste freie Nummer in einem Feature. */
export function nextNumber(numbers: readonly string[]): string {
  const highest = numbers.reduce((max, number) => Math.max(max, Number(number) || 0), 0)
  return String(highest + 1).padStart(2, '0')
}
