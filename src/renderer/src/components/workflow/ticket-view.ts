/**
 * Was Karte, Zeile und Details über ein Ticket entscheiden, ohne Oberfläche:
 * ob es nur zu lesen ist und warum, welches Wort die Karte zeigt, was der
 * Hauptknopf der Details bewirkt, welche Tasten die Details nehmen und wie
 * eine nicht gespeicherte Änderung heißt. Texte und Abfragen des Stores kommen
 * als Parameter herein.
 */
import type { PendingLink } from '../../../../shared/contract/workflow'
import type { Messages } from '../../../../shared/i18n'
import type { Session } from '../../../../shared/session'
import { closeRefusal, isArchived, isClosed, isOpenWork, ticketOfSession, type NextStart } from '../../../../shared/workflow/board'
import type { Criterion, Feature, Ticket } from '../../../../shared/workflow/model'
import { pathProblem, relativePath } from '../../../../shared/workflow/paths'
import type { PendingChange } from '../../stores/workflow'

type WorkflowText = Messages['workflow']

/** Warum ein Ticket nur zu lesen ist; `undefined`: Es lässt sich bearbeiten. */
type ReadOnlyReason = 'archived' | 'sunset' | 'closed'

interface TicketAccess {
  archived: boolean
  /** Geschlossen, archiviert oder im eingestellten Feature: nur lesen. */
  readOnly: boolean
  /** Geschlossen, nicht archiviert, das Feature läuft noch: „Wieder öffnen“. */
  reopenable: boolean
  reason: ReadOnlyReason | undefined
}

/**
 * Was die Details an einem Ticket erlauben. Archivieren und Wiederherstellen
 * gehen immer, „Wieder öffnen“ nur bei geschlossenen im laufenden Feature.
 */
export function ticketAccess(ticket: Ticket, sunset: boolean): TicketAccess {
  const archived = isArchived(ticket)
  const closed = isClosed(ticket)
  const readOnly = closed || archived || sunset
  const reason: ReadOnlyReason | undefined = archived ? 'archived' : sunset ? 'sunset' : readOnly ? 'closed' : undefined
  return { archived, readOnly, reopenable: closed && !archived && !sunset, reason }
}

/** Ein offenes Ticket fragt vor dem Archivieren nach; geschlossene und verworfene nicht. */
export function archiveNeedsConfirmation(ticket: Ticket): boolean {
  return !isClosed(ticket) && ticket.status !== 'wontfix'
}

/** Die Statuszeile ohne das Wort vorn, falls dahinter ein Kommentar steht: „mit Kommentar“. */
export function statusComment(statusText: string): string {
  return statusText.replace(/^[`*_]*[\w-]+[`*_]*\s*[—–:-]?\s*/, '')
}

/** Geprüfte Kriterien und ihr Anteil in Prozent, für Zähler und Balken. */
export function criteriaProgress(criteria: readonly Criterion[]): { checked: number; percent: number } {
  const checked = criteria.filter((criterion) => criterion.checked).length
  return { checked, percent: criteria.length ? Math.round((checked / criteria.length) * 100) : 0 }
}

/** Ob das Kriterium an dieser Stelle mit diesem Text geprüft ist, nach dem Schreiben oder dem Scheitern. */
export function criterionChecked(ticket: Ticket | undefined, index: number, label: string): boolean {
  return !!ticket?.criteria.find((criterion, at) => at === index && criterion.label === label)?.checked
}

/** Die verknüpfte Session, die der nächste Schritt nennt, als volle Session; `undefined`, wenn es sie nicht mehr gibt. */
export function nextSession(next: NextStart | undefined, sessions: readonly Session[] | undefined): Session | undefined {
  const linked = next?.session
  return linked && sessions?.find((one) => one.id === linked.id)
}

/**
 * Der Hinweis über den Aktionen der Details: was der Hauptknopf bewirkt oder
 * warum er nicht geht. `openFirst`: Der Hauptknopf öffnet diese Session.
 * `target`: die Spalte, in die der Start das Ticket schiebt.
 */
export function footerHint(
  ticket: Ticket,
  facts: {
    reopenable: boolean
    resolvedFromWord: string
    next: NextStart | undefined
    openFirst: Session | undefined
    tickets: readonly Ticket[]
    target: string | undefined
  },
  text: WorkflowText
): string {
  if (facts.reopenable) return text.reopen.hint(facts.resolvedFromWord)
  const step = facts.next
  if (!step) return ''
  if (facts.openFirst) return text.ticketDetails.openHint[facts.openFirst.status ?? ''] ?? ''
  if (!step.canStart) return step.reason ? text.startRefusal[step.reason] : ''
  if (!closeRefusal(ticket, facts.tickets)) return text.ticketDetails.closeHint
  return text.ticketDetails.startHint(facts.target)
}

/** Was eine Taste in den Details tut: Esc schließt, Strg/Cmd+Enter startet, Strg/Cmd+1 und 2 wechseln die Ansicht. */
type DetailsKey = 'close' | 'primary' | 'overview' | 'markdown'

export function detailsKey(
  event: Pick<KeyboardEvent, 'key' | 'defaultPrevented' | 'shiftKey' | 'altKey'>,
  facts: {
    /** Strg unter Windows und Linux, Cmd unter macOS. */
    modifier: boolean
    /** Ein Dialog oder die Dateisuche hat die Tasten. */
    covered: boolean
    /** Der Hauptknopf tut gerade etwas. */
    canPrimary: boolean
  }
): DetailsKey | undefined {
  if (event.defaultPrevented || facts.covered) return undefined
  if (event.key === 'Escape') return 'close'
  if (!facts.modifier || event.shiftKey || event.altKey) return undefined
  if (event.key === 'Enter') return facts.canPrimary ? 'primary' : undefined
  if (event.key === '1') return 'overview'
  if (event.key === '2') return 'markdown'
  return undefined
}

/** Die nicht gespeicherte Änderung in Worten, für den Kasten in den Details. */
export function pendingText(waiting: PendingChange | undefined, text: WorkflowText): string {
  if (!waiting) return ''
  return waiting.reason === 'changed'
    ? text.pending.conflict(waiting.description)
    : text.pending.failed(waiting.description, text.ticket.writeFailed(waiting.message ?? ''))
}

/** Welches Wort links auf Karte und Zeile steht. */
type StateWord = 'archived' | 'closed' | 'starting' | 'session' | 'blocked' | 'status' | 'none'

interface CardState {
  word: StateWord
  /** Die verknüpfte Session, die die Karte zeigt und öffnet. */
  session: Session | undefined
  /** Braucht dich oder läuft: Öffnen ist die Handlung, kein neuer Start. */
  preferOpen: boolean
  /** Der Knopf zum Öffnen der Session steht da. */
  showSession: boolean
  /** Der Start steht da. */
  canStart: boolean
  /** Nur der Bau eines fertig beschriebenen Tickets bekommt den Akzent. */
  accent: boolean
}

/**
 * Der Stand eines Tickets auf Karte und Zeile. Erledigt geht vor allem; eine
 * Session, die dich braucht oder läuft, vor Blockern; danach Blocker, dann eine
 * andere Session, dann das Statuswort. Startet gerade eine Session, gibt es
 * keinen zweiten Start.
 */
export function cardState(
  ticket: Ticket,
  facts: { next: NextStart | undefined; session: Session | undefined; starting: boolean; blocked: boolean }
): CardState {
  const done = isClosed(ticket) || isArchived(ticket)
  const session = facts.session
  const preferOpen = !done && !!session && !!facts.next?.preferOpen
  const showSession = !done && !!session
  const starting = !done && !session && facts.starting
  const canStart = !!facts.next?.canStart && !preferOpen && !starting
  const accent = facts.next?.phase === 'build' && ticket.status === 'ready-for-agent'
  return { word: stateWord(ticket, { preferOpen, showSession, starting, blocked: facts.blocked }), session, preferOpen, showSession, canStart, accent }
}

function stateWord(ticket: Ticket, facts: { preferOpen: boolean; showSession: boolean; starting: boolean; blocked: boolean }): StateWord {
  if (isArchived(ticket)) return 'archived'
  if (isClosed(ticket)) return 'closed'
  if (facts.starting) return 'starting'
  if (facts.preferOpen) return 'session'
  if (facts.blocked) return 'blocked'
  if (facts.showSession) return 'session'
  return ticket.status ? 'status' : 'none'
}

/**
 * Was mit einem Pfad geschieht, der als Dateireferenz ankommt (gezogen,
 * gewählt, getippt): hinzufügen (relativ zum Ordner), schon da, oder ein
 * Hinweis zur Eingabe, weil er außerhalb liegt oder keine Datei sein kann.
 */
export function referenceToAdd(
  path: string,
  references: readonly string[]
): { add: string } | { already: string } | { problem: 'unsupported' | 'outside' } {
  const relative = relativePath(path)
  if (!relative) return { problem: pathProblem(path) === 'unsupported' ? 'unsupported' : 'outside' }
  return references.includes(relative) ? { already: relative } : { add: relative }
}

/**
 * Was eine Session über ihr Ticket zeigt, an Kachel und Kopf: verknüpft (der
 * Chip zum Ticket), Verknüpfung gescheitert (mit „Feature #04“ oder dem Pfad,
 * wenn das Ticket fehlt), oder das Angebot zu verknüpfen, wenn es ein offenes
 * Ticket in einem laufenden Feature gibt. `undefined`: nichts.
 */
type SessionTicket =
  | { kind: 'linked'; ticket: Ticket }
  | { kind: 'failed'; label: string }
  | { kind: 'offer' }

export function sessionTicket(
  sessionId: string | undefined,
  tickets: readonly Ticket[],
  features: readonly Feature[],
  failedLinks: readonly PendingLink[]
): SessionTicket | undefined {
  if (!sessionId) return undefined
  const linked = ticketOfSession(tickets, sessionId)
  if (linked) return { kind: 'linked', ticket: linked }
  const link = failedLinks.find((one) => one.sessionId === sessionId)
  if (link) {
    const target = tickets.find(({ path }) => path === link.path)
    return { kind: 'failed', label: target ? `${featureTitle(features, target.feature)} #${target.number}` : link.path }
  }
  const open = tickets.some((one) => isOpenWork(one) && !features.find(({ id }) => id === one.feature)?.sunset)
  return open ? { kind: 'offer' } : undefined
}

/** Der Name eines Features, sonst seine ID. */
export function featureTitle(features: readonly Feature[], id: string): string {
  return features.find((feature) => feature.id === id)?.title ?? id
}
