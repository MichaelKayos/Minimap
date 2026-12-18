/**
 * Das Abo der Ereignisse des Katalogs (erweiterungen/14, ADR 0027): Eine
 * Verbindung jeder Art nennt die Namen, die sie bekommen will; die Abos
 * (`liveEvents` in `page/event-sink.ts`) enden mit ihrem Bereich. Nachgelesen
 * wird aus dem Journal (erweiterungen/15, Port `EventJournal`). Eigene Ereignisse
 * `ext.<id>.*` (erweiterungen/16) liefert `since` nur, solange der Katalog sie
 * kennt (`accepts`); ohne Katalog nur die des Kerns.
 */
import { events } from '../../../shared/contract/events/subscribe'
import type { LiveEvents } from '../../page/event-sink'
import type { Disposable } from '../../ports/disposable'
import type { EventJournal } from '../../ports/event-journal'
import type { ExtensionEvents } from '../plugins/extension-events'
import type { AppRouter } from '../sender'

export function routeEvents(
  router: AppRouter,
  live: Pick<LiveEvents, 'subscribe' | 'ack'>,
  journal: Pick<EventJournal, 'since'>,
  catalog: Pick<ExtensionEvents, 'accepts'> = { accepts: ({ name }) => !name.startsWith('ext.') }
): Disposable {
  return router.area(events, {
    subscribe: ({ names }, sender) => live.subscribe(sender, names),
    ack: ({ id }, sender) => live.ack(sender, id),
    since: ({ cursor }) => journal.since(cursor, catalog.accepts)
  })
}
