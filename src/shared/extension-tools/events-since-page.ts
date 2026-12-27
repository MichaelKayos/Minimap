/**
 * Was `events_since` (architecture/126) mit einer Frage tut, die zur Form passt (`./events-since.ts`): prüfen, ob die
 * Namen im Katalog stehen und `where` zu ihnen passt, aus dem Journal nur das Gewollte behalten und die Antwort
 * bauen. Die Antwort hat höchstens `JOURNAL_PAGE` Ereignisse, `more` und den Cursor zum Weiterlesen; ein abgelaufener
 * oder unbekannter Cursor ist `expired`. Was eine abgeschaltete Erweiterung meldete, filtert der Kern vorher heraus
 * (der Katalog zur Laufzeit, `main/ipc/routes/all.ts`). Die Nutzlast trägt nur Kennungen und Wörter (Q31), kein
 * Geheimnis. Lädt den Katalog; nur der Hauptprozess nimmt diese Datei.
 */
import { eventOwner, type CoreEvent, type CoreEventName } from '../contract/events'
import { isExtEventName } from '../contract/events/extension'
import { JOURNAL_PAGE } from '../contract/events/since'
import { fitsWhere } from '../contract/events/fits-where'
import { matchesWhere } from '../contract/events/where'
import type { EventsSinceQuery } from './events-since'

/** Ob jeder Name im Katalog steht oder ein eigener `ext.<id>.*` ist und der Filter zu jedem passt (`fitsWhere`). */
export function sinceFits(query: EventsSinceQuery): boolean {
  return (query.names ?? []).every((name) => {
    if (isExtEventName(name)) return true
    return eventOwner(name) !== undefined && fitsWhere(name as CoreEventName, query.where)
  })
}

/** Welche Ereignisse des Journals die Frage will: genannte Namen, passend zu `where`. */
export function sinceKeep(query: EventsSinceQuery): (event: CoreEvent) => boolean {
  const names = query.names && new Set<string>(query.names)
  return (event) => (!names || names.has(event.name)) && matchesWhere(event.payload, query.where)
}

/** Was das Journal lieferte, als Antwort: die Seite mit `more` und dem Cursor zum Weiterlesen, oder `expired`. */
export function sincePage(
  read: { readonly events: readonly CoreEvent[]; readonly more: boolean } | { readonly reason: 'expired' },
  query: EventsSinceQuery
):
  | { readonly ok: true; readonly result: { events: CoreEvent[]; more: boolean; cursor?: string } }
  | { readonly reason: 'expired' } {
  if ('reason' in read) return { reason: read.reason }
  const limit = query.limit ?? JOURNAL_PAGE
  const events = read.events.slice(0, limit)
  const cursor = events.at(-1)?.id ?? query.cursor
  const more = read.more || read.events.length > limit
  return { ok: true, result: cursor === undefined ? { events, more } : { events, more, cursor } }
}
