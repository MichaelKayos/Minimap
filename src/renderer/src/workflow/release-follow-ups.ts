/**
 * Die Meldungen auf der Seite eines veröffentlichten Releases als Zeilen mit Wort (releases/12), ohne Vue. Auflösen und
 * Zählen macht `shared/releases/scope.ts`.
 */
import type { Release } from '../../../shared/releases/model'
import { countProgress, resolveTickets, ticketsOf } from '../../../shared/releases/scope'
import { referenceOf } from './release-tickets'
import { ticketWord, type ReleaseSource, type TicketWord } from './releases-view'

interface FollowUpRow {
  /** `<bereich>/NN`, wie in der Datei. */
  readonly id: string
  /** „alpha #04“. */
  readonly reference: string
  /** Das Ticket; fehlt, wenn es keines gibt. */
  readonly found?: { readonly title: string; readonly type: string; readonly state: TicketWord }
}

export interface FollowUpsView {
  readonly rows: readonly FollowUpRow[]
  /** So viele sind offen: nicht erledigt und nicht verworfen (D12); „nicht gefunden“ zählt nicht. */
  readonly open: number
}

/** Je Ticket aus `follow_ups` eine Zeile, in der Reihenfolge der Datei. */
export function followUpsView({ followUps }: Pick<Release, 'followUps'>, source: ReleaseSource): FollowUpsView {
  const entries = resolveTickets(followUps, source)
  const rows = entries.map(({ id, tickets: [ticket] }): FollowUpRow => {
    const reference = referenceOf(id, source)
    if (!ticket) return { id, reference }
    return { id, reference, found: { title: ticket.title, type: ticket.type, state: ticketWord(ticket, source) } }
  })
  const { done, total } = countProgress(ticketsOf(entries), source)
  return { rows, open: total - done }
}
