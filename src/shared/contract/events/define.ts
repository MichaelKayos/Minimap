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
import { eventIdSchema, type EventId, type AbsolutePath } from '../../brands'
import { CLIENT_KINDS, type EventEntry } from '../define'

/** Die Hülle eines Ereignisses, wie jede Verbindung es bekommt. */
export interface CoreEvent<Name extends string = string, Payload = unknown> {
  readonly name: Name
  /** `<startkennung>:<nummer>`, fortlaufend je Start (`eventIdSchema`). */
  readonly id: EventId
  /** Wann der Sink es annahm, in Millisekunden seit 1970. */
  readonly at: number
  readonly payload: Payload
  /** Nur aus der Instanzzuordnung im Kern. null bezeichnet die globale Installation. */
  readonly origin?: { readonly version: 1; readonly environment: AbsolutePath | null }
}

/** Ein offener Pull Request, soweit sein Stand ein Ereignis noch erkennen lässt. */
export interface PullStanding {
  readonly draft: boolean
  readonly labels: readonly string[]
  readonly checks: 'running' | 'passed' | 'failed' | null
}

/**
 * Die Gruppe eines Ereignisses im Eventkatalog (agenten-zugriff/79). Ihre Folge steht in
 * `src/shared/agent-api/event-groups.ts`; `./catalog.ts` prüft beim Übersetzen, dass beide dasselbe nennen.
 */
export type EventGroup = 'sessions' | 'work' | 'code' | 'workflows' | 'pages' | 'app' | 'extensions'

/** Ein Ereignis, wie `coreEvent` es baut: noch ohne Gruppe und darum noch nicht im Katalog. */
export interface UngroupedEvent<Name extends string = string, Payload = unknown> extends EventEntry<
  CoreEvent<Name, Payload>
> {
  readonly name: Name
  /** Ein Satz, was geschah; er steht im Manifest als `description` und daraus im Katalog der Doku. */
  readonly summary: string
  readonly payload: v.GenericSchema<unknown, Payload>
  /**
   * Eine Nutzlast als Beispiel (architecture/126): Sie steht in `list_events` und im Katalog der Doku, und
   * `tests/lint/ereignisse-des-kerns.test.ts` prüft sie gegen `payload`, damit sie nicht veraltet.
   */
  readonly example: Readonly<Record<string, unknown>>
  /**
   * Es meldet einen gemergten Pull Request (workflows/77): Sein Branch ist fertig und kann auf GitHub schon fehlen. Ein
   * Lauf dazu arbeitet darum vom Zielbranch aus.
   */
  readonly merged?: true
  /**
   * „Vorhandene aufnehmen“ (workflows/86): Was die Nutzlast über die Kennungen eines Pull Requests hinaus trüge, meldete das
   * Ereignis seinen Stand von jetzt; leer: Er passt nicht. Fehlt es, lässt sich das Ereignis am Stand nicht erkennen, etwa
   * ein Merge oder eine abgegebene Review.
   */
  readonly standing?: (pull: PullStanding) => readonly Readonly<Record<string, string>>[]
  /** Auch Aufrufer des Katalogs bekommen es, mit `events.subscribe` (`forCallers`); ohne nur Fenster und Erweiterungen. */
  readonly forCallers?: true
}

/** Ein Eintrag des Katalogs: ein Ereignis des Vertrags mit Name, Satz, Schema der Nutzlast und Gruppe. */
export interface CoreEventEntry<Name extends string = string, Payload = unknown> extends UngroupedEvent<Name, Payload> {
  readonly group: EventGroup
}

/** Je Ereignis einzeln, auch in einer Vereinigung: So bleibt zu jedem Namen seine Nutzlast. */
type WithGroup<Entry> = Entry extends UngroupedEvent<infer Name, infer Payload> ? CoreEventEntry<Name, Payload> : never
type Grouped<Entries extends readonly UngroupedEvent[]> = { -readonly [K in keyof Entries]: WithGroup<Entries[K]> }

/**
 * Gibt Ereignissen ihre Gruppe im Eventkatalog (`events.list`, `docs/ereignisse.md`). Ohne sie nimmt der Katalog keines
 * an: Der Typ scheitert.
 */
export const inGroup = <const Entries extends readonly UngroupedEvent[]>(
  group: EventGroup,
  entries: Entries
): Grouped<Entries> => entries.map((entry) => ({ ...entry, group })) as unknown as Grouped<Entries>

/**
 * Gibt Ereignisse für Aufrufer des Katalogs frei (agenten-zugriff/42): Agenten, fremde Clients und die CLI abonnieren sie
 * mit `events.subscribe`, jeder nur für seinen Ordner. Voreingestellt ist zu. Nicht hinein gehört, was über andere
 * Aufrufer spricht (`access.*`) oder den Rechner statt eines Ordners meint. Ein Ereignis ohne `environment` in der
 * Nutzlast bekommt auch dann niemand.
 */
export const forCallers = <const Entries extends readonly UngroupedEvent[]>(entries: Entries): Entries =>
  entries.map((entry) => ({ ...entry, forCallers: true as const })) as unknown as Entries

/** Ein Name `<bereich>.<was-geschah>`, beide Teile in kebab-case. */
export const CORE_EVENT_NAME = /^[a-z]+(?:-[a-z]+)*\.[a-z]+(?:-[a-z]+)*$/

/**
 * Ein Feld der Nutzlast heißt wie die des Kerns: klein beginnend, Buchstaben und Ziffern (`sessionId`). Hier und nicht
 * in `./extension.ts`, damit der Filter `where` (`./where.ts`) ohne den Katalog auskommt (architecture/126).
 */
export const PAYLOAD_KEY = /^[a-z][A-Za-z0-9]{0,39}$/

/** So viele Felder hat eine Nutzlast höchstens. */
export const PAYLOAD_FIELDS = 20

/** Ein Steuerzeichen (C0 und C1, auch Zeilenumbrüche). */
const isControl = (code: number): boolean => code < 0x20 || (code >= 0x7f && code <= 0x9f)

/**
 * Eine Kennung in der Nutzlast: ein Pfad, eine ID, ein Wort; eine Zeile, ohne Steuerzeichen. Hier und nicht in
 * `./extension.ts`, damit `defineEvents` den Katalog (`./index.ts`) nicht lädt: Eine Kern-Erweiterung steht selbst
 * darin.
 */
export const payloadWord = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(4_096),
  v.check((text) => ![...text].some((char) => isControl(char.charCodeAt(0))))
)

/** Der Zeitpunkt: ganze Millisekunden seit 1970. */
export const eventTime = v.pipe(v.number(), v.safeInteger(), v.minValue(0))

/**
 * Ein Ereignis des Kerns. Der Kanal ist sein Name; alle Arten von Verbindungen
 * dürfen es abonnieren (Q30). `summary` ist ein englischer Satz (erweiterungen/20): Er steht im Manifest, in `list_events`
 * und im Katalog der Doku, wie die Beschreibungen der MCP-Werkzeuge. `example` ist eine Nutzlast, wie sie vorkommen
 * kann (architecture/126): erfundene Kennungen, kein Pfad eines echten Rechners; Marken schreibt man als Text.
 */
export function coreEvent<const Name extends string, const Entries extends v.ObjectEntries>(
  name: Name,
  summary: string,
  entries: Entries,
  example: v.InferInput<v.ObjectSchema<Entries, undefined>>,
  traits: Pick<CoreEventEntry, 'merged' | 'standing'> = {}
): UngroupedEvent<Name, v.InferOutput<v.ObjectSchema<Entries, undefined>>> {
  const payload = v.object(entries)
  const value = v.pipe(
    v.object({ name: v.literal(name), id: eventIdSchema, at: eventTime, payload }),
    v.description(summary)
  ) as v.GenericSchema<unknown, CoreEvent<Name, v.InferOutput<typeof payload>>>
  return {
    kind: 'event',
    channel: name,
    value,
    key: undefined,
    clients: CLIENT_KINDS,
    role: undefined,
    name,
    summary,
    payload,
    example: example as Readonly<Record<string, unknown>>,
    ...traits
  }
}

/** Die Umgebung, in der es geschah: ihr Ordner, wie der Kern ihn beim Öffnen auflöste. */
export const environment = v.pipe(v.string(), v.nonEmpty(), v.maxLength(4_096), v.brand('AbsolutePath'))
