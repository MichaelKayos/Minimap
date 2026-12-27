/**
 * Ereignisse lesen im Haupt-Teil einer Kern-Erweiterung (architecture/124, erweiterungen/16 Kriterium 1):
 * `scope.events` aus `provides(parts, used, scope)` hat dieselben `on`, `once` und `since` wie ein Fenster, der
 * Erweiterungs-Host und die API v1 der Nutzer-Erweiterungen, mit `where` und den Typen des Katalogs. Die Abos laufen
 * im Hauptprozess (`page/local-events.ts`), ohne Verbindung; sie enden mit dem Bereich der Erweiterung (Abschalten,
 * Fehlschlag). Endet er, meldet `on` nichts mehr an.
 */
import type { EventId } from '../../../shared/brands'
import { onceVia, type EventsApi, type OnOptions } from '../../../shared/contract/events/subscribe'
import type { Scope } from '../../lifecycle'

/** Was eine Kern-Erweiterung von den Ereignissen sieht. */
export type PluginEvents = Pick<EventsApi, 'on' | 'once' | 'since'>

/** Woher sie kommen: die Abonnenten im Hauptprozess und das Journal mit dem Katalog zur Laufzeit. */
export type PluginEventFeed = Pick<EventsApi, 'on' | 'since'>

/** Ohne Quelle (in Tests ohne Sink): keine Ereignisse, eine leere Seite. */
const none: PluginEventFeed = {
  on: () => () => {},
  since: async () => ({ events: [], more: false })
}

export function scopedEvents(scope: Pick<Scope, 'own' | 'alive'>, feed: PluginEventFeed = none): PluginEvents {
  function on(name: string, handler: (event: never) => void, options?: OnOptions<unknown>): () => void {
    if (!scope.alive) return () => {}
    const off = (feed.on as (n: string, h: (event: never) => void, o?: OnOptions<unknown>) => () => void)(
      name,
      handler,
      options
    )
    scope.own({ dispose: off })
    return off
  }
  return {
    on: on as EventsApi['on'],
    once: onceVia(on as EventsApi['on']),
    since: (cursor: EventId) => feed.since(cursor)
  }
}
