/**
 * Nachlesen nach einer Lücke (erweiterungen/09, Hinweis aus 15, ADR 0024): Wer getrennt wurde (`slow-consumer`) oder
 * neu verbindet, liest mit `events.since` ab der letzten `id` Seite für Seite nach, bis `more` fehlt. Ist der Cursor
 * abgelaufen, lautet die Antwort `expired`: Dann liest der Client den Stand neu, statt Ereignisse zu raten. Neu
 * verbinden selbst ist Sache des Erweiterungs-Hosts (erweiterungen/12).
 */
import type { EventId } from '../brands'
import type { CoreEvent } from '../contract/events'
import type { EventsApi } from '../contract/events/subscribe'
import type { Refused } from '../file-problem'

/** Mehr Seiten liest ein Aufruf nicht; der Rest kommt beim nächsten (500 je Seite, `JOURNAL_PAGE`). */
const MAX_PAGES = 100

type CatchUpResult = { readonly cursor: EventId } | Refused<'expired'>

export async function catchUp(
  events: Pick<EventsApi, 'since'>,
  cursor: EventId,
  handle: (event: CoreEvent) => void
): Promise<CatchUpResult> {
  let last = cursor
  for (let page = 0; page < MAX_PAGES; page++) {
    const read = await events.since(last)
    if ('reason' in read) return read
    for (const event of read.events) {
      handle(event)
      last = event.id
    }
    if (!read.more || read.events.length === 0) break
  }
  return { cursor: last }
}
