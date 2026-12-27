/**
 * Der Katalog der eigenen Ereignisse der Erweiterungen im Kern (erweiterungen/16, Q32, ADR 0027): Was eine laufende
 * Nutzer-Erweiterung in ihrem Manifest unter `events` erklärt, gehört dazu, solange sie läuft. Schaltet man sie ab,
 * schlägt sie fehl oder fehlt sie, verschwinden ihre Ereignisse aus dem Katalog.
 *
 * - **Senden** (`publish`): nur unter `ext.<eigene id>.*`, nie ein Ereignis des Kerns oder einer fremden Kennung
 *   (`not-own`); nur, wenn die Erweiterung für den Absender läuft (im Fenster für dessen Ordner, im Erweiterungs-Host
 *   als Haupt-Teil, sonst `not-running`); nur, was ihr Manifest erklärt (`unknown-event`), mit einer Nutzlast nach
 *   seinem Schema (`invalid-payload`). Dann vergibt der Sink `id` und `at` und schreibt ins Journal.
 * - **Nachlesen** (`accepts`): Ein eigenes Ereignis aus dem Journal geht nur hinaus, wenn eine laufende Erweiterung
 *   es noch mit passendem Schema erklärt. Alte Zeilen einer abgeschalteten oder entfernten Erweiterung überspringt
 *   `events.since` ohne Fehler, wie jede Zeile, die nicht zum Katalog gehört; ein Cursor darauf gilt weiter.
 *
 * Ereignisse bleiben nur zum Lesen: Senden gibt nur die `id` zurück, kein Abonnent kann etwas verhindern.
 */
import * as v from 'valibot'
import type { EventId } from '../../../shared/brands'
import type { CoreEvent } from '../../../shared/contract/events'
import { ownerOf, type ExtPayload } from '../../../shared/contract/events/extension'
import type { PublishReason } from '../../../shared/contract/extension-events'
import { ownEventPayloadOf, type ExtensionManifest } from '../../../shared/extension-api/manifest'
import type { OwnEventSink } from '../../page/event-sink'
import type { Connection } from '../../ports/connection'

type PublishResult = { readonly id: EventId } | { readonly reason: PublishReason }

interface Options {
  /** Die Manifeste der Erweiterungen, die gerade laufen dürfen: bereit, an, nicht fehlgeschlagen. */
  running(id: string, origin: NonNullable<CoreEvent['origin']>): ExtensionManifest | undefined
  /** Das Manifest der Erweiterung `id`, wenn sie für diesen Absender läuft; sonst `undefined`. */
  runningFor(
    sender: Connection,
    id: string
  ): Promise<{ manifest: ExtensionManifest; origin: NonNullable<CoreEvent['origin']> } | undefined>
  sink: Pick<OwnEventSink, 'publishOwn'>
}

export interface ExtensionEvents {
  publish(sender: Connection, input: { extension: string; name: string; payload: unknown }): Promise<PublishResult>
  /** Ob ein Ereignis aus dem Journal zum Katalog gehört: jedes des Kerns, ein eigenes nur, solange es erklärt ist. */
  accepts(event: CoreEvent): boolean
}

/** Ob `manifest` das Ereignis `event` erklärt und `payload` zu seinem Schema passt. */
function declares(
  manifest: ExtensionManifest,
  event: string,
  payload: unknown
): 'unknown-event' | 'invalid-payload' | undefined {
  const spec = manifest.events[event]
  if (!spec) return 'unknown-event'
  return v.is(ownEventPayloadOf(spec), payload) ? undefined : 'invalid-payload'
}

export function createExtensionEvents(options: Options): ExtensionEvents {
  return {
    async publish(sender, { extension, name, payload }) {
      const owner = ownerOf(name)
      if (!owner || owner.id !== extension) return { reason: 'not-own' }
      const senderPart = await options.runningFor(sender, extension)
      if (!senderPart) return { reason: 'not-running' }
      const refused = declares(senderPart.manifest, owner.event, payload)
      if (refused) return { reason: refused }
      // Geprüft gegen das Schema des Manifests: nur Wörter.
      return (
        options.sink.publishOwn(`ext.${owner.id}.${owner.event}`, payload as ExtPayload, senderPart.origin) ?? {
          reason: 'invalid-payload'
        }
      )
    },
    accepts(event) {
      const owner = ownerOf(event.name)
      if (!owner) return !event.name.startsWith('ext.')
      if (!event.origin) return false
      const manifest = options.running(owner.id, event.origin)
      return !!manifest && !declares(manifest, owner.event, event.payload)
    }
  }
}
