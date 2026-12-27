/**
 * Tickets über ihre Kennung `<bereich>/NN` nennen und finden: für die Zeilen der Freigabekriterien und Meldungen und für
 * die Suche in „Kriterium hinzufügen …“ und „Meldung zuordnen …“ (releases/10 und 12), ohne Vue.
 */
import { ticketEntry } from '../../../shared/releases/scope'
import { isScopeEntry } from '../../../shared/releases/values'
import type { Ticket } from '../../../shared/workflow/model'
import { ticketReference, ticketWord, type ReleaseSource, type TicketWord } from './releases-view'

/** „alpha #04“ aus `<bereich>/NN`, auch wenn es das Ticket nicht gibt. */
export function referenceOf(id: string, source: ReleaseSource): string {
  const at = id.lastIndexOf('/')
  return ticketReference({ feature: id.slice(0, at), number: id.slice(at + 1) }, source)
}

/** Ein Ticket zur Wahl; `id` ist `<bereich>/NN`. */
interface TicketChoice {
  readonly id: string
  readonly reference: string
  readonly title: string
  readonly state: TicketWord
}

const choiceOf = (ticket: Ticket, source: ReleaseSource): TicketChoice => ({
  id: ticketEntry(ticket).id,
  reference: ticketReference(ticket, source),
  title: ticket.title,
  state: ticketWord(ticket, source)
})

/** Die ersten `limit` Tickets, deren Kennung oder Titel jedes Wort der Suche enthält; auch erledigte, ohne `except`. */
export function ticketChoices(
  query: string,
  source: ReleaseSource,
  limit: number,
  except: readonly string[] = []
): TicketChoice[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const fits = (ticket: Ticket): boolean => {
    const text = `${ticketReference(ticket, source)} ${ticket.title}`.toLowerCase()
    const entry = ticketEntry(ticket)
    return isScopeEntry(entry) && !except.includes(entry.id) && words.every((word) => text.includes(word))
  }
  return source.tickets
    .filter(fits)
    .slice(0, limit)
    .map((ticket) => choiceOf(ticket, source))
}

/** Das gewählte Ticket im Feld: „alpha #04 Titel“, ohne Titel, wenn es das Ticket nicht gibt; `''` ohne Wahl. */
export function chosenLabel(id: string | undefined, source: ReleaseSource): string {
  if (id === undefined) return ''
  const ticket = source.tickets.find((one) => ticketEntry(one).id === id)
  return ticket ? `${ticketReference(ticket, source)} ${ticket.title}` : referenceOf(id, source)
}
