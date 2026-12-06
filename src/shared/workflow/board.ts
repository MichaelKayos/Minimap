/** Regeln des Boards: Spalte, Blockaden, Zähler und was mit einem Ticket geht. */
import { statusWord } from './markdown'
import type { Feature, Ticket, WorkflowConfig } from './model'

export const isClosed = (ticket: Pick<Ticket, 'status'>): boolean => ticket.status === 'resolved'
export const isArchived = (ticket: Pick<Ticket, 'status'>): boolean => ticket.status === 'archived'

/** Erledigt für Abhängigkeiten: geschlossen, auch wenn es danach archiviert wurde. */
const isDone = (ticket: Pick<Ticket, 'status' | 'archivedFrom'>): boolean =>
  isClosed(ticket) || (isArchived(ticket) && statusWord(ticket.archivedFrom) === 'resolved')

/** Wird ein offenes Ticket bei „Feature einstellen“ zu `wontfix`? */
export const isOpenWork = (ticket: Pick<Ticket, 'status'>): boolean =>
  !isClosed(ticket) && !isArchived(ticket) && ticket.status !== 'wontfix'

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
    .filter(({ ticket: blocker }) => !blocker || !isDone(blocker))
}

export interface TicketCounts {
  /** Alle nicht geschlossenen und nicht archivierten, auch die blockierten. */
  open: number
  blocked: number
  closed: number
  /** Zählen zu keinem der anderen. */
  archived: number
}

export function countTickets(tickets: readonly Ticket[], all: readonly Ticket[] = tickets): TicketCounts {
  let closed = 0
  let blocked = 0
  let archived = 0
  for (const ticket of tickets) {
    if (isArchived(ticket)) archived++
    else if (isClosed(ticket)) closed++
    else if (openBlockers(ticket, all).length) blocked++
  }
  return { open: tickets.length - closed - archived, blocked, closed, archived }
}

/** Ein Ticket darf in diese Spalte: nicht geschlossen oder archiviert, nicht in die geschlossene Spalte. */
export function canMove(ticket: Ticket, target: string, config: WorkflowConfig): boolean {
  return !isClosed(ticket) && !isArchived(ticket) && target !== config.mapping.resolved && config.columns.some(({ id }) => id === target)
}

/** Schließen geht, wenn alle Kriterien geprüft und alle Abhängigkeiten aufgelöst sind. */
export function closeRefusal(ticket: Ticket, tickets: readonly Ticket[]): 'closed' | 'criteria' | 'blocked' | undefined {
  if (isClosed(ticket) || isArchived(ticket)) return 'closed'
  if (!ticket.criteria.length || ticket.criteria.some(({ checked }) => !checked)) return 'criteria'
  if (openBlockers(ticket, tickets).length) return 'blocked'
  return undefined
}

/** Eine Session lässt sich starten, solange das Ticket offen und nicht blockiert ist. */
export function canStartSession(ticket: Ticket, tickets: readonly Ticket[]): boolean {
  return !isClosed(ticket) && !isArchived(ticket) && ticket.status !== 'wontfix' && !openBlockers(ticket, tickets).length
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
