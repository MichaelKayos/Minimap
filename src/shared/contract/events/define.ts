/**
 * Bausteine des Ereigniskatalogs (erweiterungen/14, ADR 0027): Ein Ereignis des
 * Kerns ist ein Eintrag des Vertrags der Art `event` (`../define.ts`) mit einem
 * Namen `<bereich>.<was-geschah>`, einem Satz für den Katalog der Doku und einer
 * Nutzlast. Über jede Verbindung geht es als Hülle mit `name`, `id`, `at` und
 * `payload`; `id` und `at` vergibt nur der Sink im Hauptprozess.
 *
 * Die Nutzlast trägt nur Kennungen, Marken und Wörter aus geschlossenen Mengen,
 * keine Inhalte (Q31); `tests/lint/ereignisse-des-kerns.test.ts` prüft das für
 * jeden Eintrag. Hochfrequentes (Terminal-Ausgabe, Tasten) ist kein Ereignis
 * (Q34): Es hat eigene Ströme mit Flusskontrolle (ADR 0026).
 */
import * as v from 'valibot'
import { eventIdSchema, type EventId } from '../../brands'
import { CLIENT_KINDS, type EventEntry } from '../define'

/** Die Hülle eines Ereignisses, wie jede Verbindung es bekommt. */
export interface CoreEvent<Name extends string = string, Payload = unknown> {
  readonly name: Name
  /** `<startkennung>:<nummer>`, fortlaufend je Start (`eventIdSchema`). */
  readonly id: EventId
  /** Wann der Sink es annahm, in Millisekunden seit 1970. */
  readonly at: number
  readonly payload: Payload
}

/** Ein Eintrag des Katalogs: ein Ereignis des Vertrags mit Name, Satz und Schema der Nutzlast. */
export interface CoreEventEntry<Name extends string = string, Payload = unknown> extends EventEntry<
  CoreEvent<Name, Payload>
> {
  readonly name: Name
  /** Ein Satz, was geschah; er steht im Manifest als `description` und daraus im Katalog der Doku. */
  readonly summary: string
  readonly payload: v.GenericSchema<unknown, Payload>
}

/** Ein Name `<bereich>.<was-geschah>`, beide Teile in kebab-case. */
export const CORE_EVENT_NAME = /^[a-z]+(?:-[a-z]+)*\.[a-z]+(?:-[a-z]+)*$/

/** Der Zeitpunkt: ganze Millisekunden seit 1970. */
export const eventTime = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

/**
 * Ein Ereignis des Kerns. Der Kanal ist sein Name; alle Arten von Verbindungen
 * dürfen es abonnieren (Q30). `summary` ist ein englischer Satz (erweiterungen/20): Er steht im Manifest, in `list_events`
 * und im Katalog der Doku, wie die Beschreibungen der MCP-Werkzeuge.
 */
export function coreEvent<const Name extends string, const Entries extends v.ObjectEntries>(
  name: Name,
  summary: string,
  entries: Entries
): CoreEventEntry<Name, v.InferOutput<v.ObjectSchema<Entries, undefined>>> {
  const payload = v.object(entries)
  const value = v.pipe(
    v.object({ name: v.literal(name), id: eventIdSchema, at: eventTime, payload }),
    v.description(summary)
  ) as v.GenericSchema<unknown, CoreEvent<Name, v.InferOutput<typeof payload>>>
  return { kind: 'event', channel: name, value, key: undefined, clients: CLIENT_KINDS, name, summary, payload }
}

/** Die Umgebung, in der es geschah: ihr Ordner, wie der Kern ihn beim Öffnen auflöste. */
export const environment = v.pipe(v.string(), v.nonEmpty(), v.maxLength(4_096), v.brand('AbsolutePath'))
