/**
 * Die Ereignisse der Kern-Erweiterungen im Kern (architecture/123, ADR 0033): Eine Kern-Erweiterung erklärt sie in
 * `definePlugin` (`events`), der Katalog (`shared/contract/events/index.ts`) nimmt sie auf. Zur Laufzeit gehören sie
 * nur dazu, solange ihre Erweiterung läuft, wie die eigenen Ereignisse der Nutzer-Erweiterungen (erweiterungen/16):
 *
 * - **Senden** (`publishPluginEvent`): nur aus dem Bereich des Haupt-Teils (`PluginScope.publish` in `./define.ts`,
 *   dort an die `id` gebunden), nur unter `<eigene id>.*`, nie eines des Kerns oder einer anderen Erweiterung
 *   (`not-own`), nur, was ihre `events` erklären (`unknown-event`), mit passender Nutzlast (`invalid-payload`).
 *   Endet ihr Bereich (abgeschaltet, fehlgeschlagen), meldet sie nichts mehr (`not-running`).
 * - **Abo** (`refusal`): Ein Ereignis einer Erweiterung, die nicht läuft, verschweigt der Kern nicht; die Antwort
 *   von `events.subscribe` nennt `not-running`. Abonniert ist es trotzdem (architecture/124): Läuft sie wieder,
 *   kommen ihre Ereignisse ohne neue Anmeldung.
 * - **Nachlesen** (`accepts`): Ihre alten Zeilen im Journal überspringt `events.since` ohne `expired`, solange sie
 *   nicht läuft; ein Cursor darauf gilt weiter.
 */
import type { EventId } from '../../../shared/brands'
import { eventOwner, type CoreEvent } from '../../../shared/contract/events'
import type { SubscribeReason } from '../../../shared/contract/events/subscribe'
import type { PublishReason } from '../../../shared/contract/extension-events'
import type { Refused } from '../../../shared/file-problem'
import type { OwnEventSink } from '../../page/event-sink'

/** Gesendet mit seiner `id`, oder nicht mit Grund. */
export type PluginPublishResult = { readonly id: EventId } | Refused<PublishReason>

/** Sendet `name` für die Kern-Erweiterung `owner`, wenn es ihr gehört und sie es erklärt. */
export function publishPluginEvent(
  sink: Pick<OwnEventSink, 'publishPlugin'>,
  owner: string,
  name: string,
  payload: unknown
): PluginPublishResult {
  const declared = eventOwner(name)
  if (!name.startsWith(`${owner}.`) || (declared !== undefined && declared !== owner)) return { reason: 'not-own' }
  if (declared === undefined) return { reason: 'unknown-event' }
  return sink.publishPlugin(name, payload) ?? { reason: 'invalid-payload' }
}

interface PluginEventCatalog {
  /** Ob ein Ereignis aus dem Journal zum Katalog gehört: jedes, außer dem einer Kern-Erweiterung, die nicht läuft. */
  accepts(event: Pick<CoreEvent, 'name'>): boolean
  /** Warum ein Name gerade nichts bringt; die Antwort nennt den Grund, abonniert wird er trotzdem. */
  refusal(name: string): SubscribeReason | undefined
}

/** Der Katalog zur Laufzeit: `running` sagt, ob die Kern-Erweiterung mit dieser `id` gerade läuft. */
export function pluginEventCatalog(running: (id: string) => boolean): PluginEventCatalog {
  const off = (name: string): boolean => {
    const owner = eventOwner(name)
    return owner !== undefined && owner !== 'core' && !running(owner)
  }
  return {
    accepts: ({ name }) => !off(name),
    refusal: (name) => (off(name) ? 'not-running' : undefined)
  }
}
