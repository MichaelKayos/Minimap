/**
 * Bausteine des Vertrags zwischen Oberfläche und Hauptprozess. Ein Eintrag
 * nennt Kanal, Eingabe und Ergebnis, jedes als Schema aus Valibot; die Typen
 * kommen aus den Schemas. Was wo geprüft wird, steht in
 * docs/adr/0014-ausgaben-und-ereignisse-als-schemas.md: die Eingabe im Router,
 * Ergebnis und Ereignis im Fake-Transport und im Entwicklungs-Build.
 *
 * - `request`: Die Oberfläche fragt und wartet auf ein Ergebnis (`invoke`).
 * - `message`: Die Oberfläche schickt, ohne zu warten (`send`).
 * - `event`: Der Hauptprozess meldet der Oberfläche etwas, in einer von drei Klassen (`role`, architecture/135):
 *   Zustand für eine Ansicht, Strom oder Befehl. Eine Tatsache „etwas ist passiert“ ist kein Kanal, sondern ein
 *   Ereignis des Katalogs (`./events`); Regeln in docs/ereignisse.md, Abschnitt „Kanäle neben dem Katalog“.
 *
 * Anfrage oder Nachricht: Eine Anfrage, wenn die Oberfläche das Ergebnis zeigt
 * oder darauf wartet. Eine Nachricht nur, wenn ein Scheitern für den Nutzer
 * folgenlos ist, etwa bei einem Menü, das er einfach noch einmal öffnet.
 */
import * as v from 'valibot'

/** Für Anfragen ohne Eingabe. */
export const none = v.undefined()

/** Für Anfragen ohne Ergebnis und Ereignisse ohne Wert. */
export const nothing = v.void()

/**
 * Ob ein Eintrag Daten ändert, steht an ihm selbst: `reads: true` heißt, er
 * ändert nichts im Backend. Er liest, oder er bedient nur dieses Fenster und
 * seine eigene Fläche (Menü, Dialog, Beobachten, das Terminal der Fläche). Nur
 * solche Einträge darf eine Komponente rufen (architecture/77); die Lint-Regel
 * `componentApi` in `eslint.config.js` und ihr Test lesen diese Angabe. Ohne
 * Angabe gilt ein Eintrag als ändernd.
 */
interface Access {
  readonly reads?: true
}

/**
 * Die Arten von Clients, die sich mit dem Kern verbinden (ADR 0024): Fenster,
 * der Erweiterungs-Host und später ein lokaler Client. Der Port `Connection`
 * im Hauptprozess nimmt seine Art von hier.
 */
export const CLIENT_KINDS = ['window', 'extension-host', 'local'] as const

export type ClientKind = (typeof CLIENT_KINDS)[number]

/**
 * Wer einen Eintrag rufen darf, steht an ihm selbst (architecture/113, ADR
 * 0024): `clients` ist eine Erlaubnisliste der Arten von Verbindungen, ohne
 * Angabe nur `window`. Der Router weist jede andere Art ab, bevor er die
 * Eingabe prüft (`refused`), und gibt dem Handler den Typ der Verbindung, den
 * die Liste zulässt. Ein neuer Eintrag ist für andere Clients gesperrt, bis er
 * sie nennt. `terminal.*` und `shell.*` bleiben immer `window` (Q5).
 */
interface Clients<Kind extends ClientKind> {
  readonly clients?: readonly [Kind, ...Kind[]]
}

/** Die Liste aus der Angabe, sonst nur `window`: Ohne Angabe ist `Kind` die Vorgabe `'window'`. */
function clientsOf<Kind extends ClientKind>(spec: Clients<Kind>): readonly Kind[] {
  return spec.clients ?? (['window'] as readonly ClientKind[] as readonly Kind[])
}

export interface RequestEntry<In extends v.GenericSchema, Out, Kind extends ClientKind = ClientKind> {
  readonly kind: 'request'
  readonly channel: string
  readonly input: In
  readonly output: v.GenericSchema<unknown, Out>
  readonly reads: boolean
  /** Die Arten von Verbindungen, die den Eintrag rufen dürfen; siehe `Clients`. */
  readonly clients: readonly Kind[]
}

export interface MessageEntry<In extends v.GenericSchema, Kind extends ClientKind = ClientKind> {
  readonly kind: 'message'
  readonly channel: string
  readonly input: In
  readonly reads: boolean
  /** Die Arten von Verbindungen, die den Eintrag rufen dürfen; siehe `Clients`. */
  readonly clients: readonly Kind[]
}

/** Die Arten von Verbindungen, die ein Eintrag annimmt, als Typ. */
export type ClientsOf<E> =
  E extends RequestEntry<v.GenericSchema, unknown, infer Kind>
    ? Kind
    : E extends MessageEntry<v.GenericSchema, infer Kind>
      ? Kind
      : never

/**
 * Die Klasse eines Kanals neben dem Katalog (architecture/135, docs/ereignisse.md):
 *
 * - `state`: Zustand für eine Ansicht. Der Wert ist der Stand selbst (oft mit Revision), kein bloßes „neu lesen“.
 * - `stream`: hohe Frequenz oder Teile einer Antwort, etwa Ausgabe eines Terminals oder Treffer einer Suche.
 * - `command`: Frage, Befehl oder Antwort an eine Verbindung, oft mit `requestId`, etwa eine Wahl im Menü.
 *
 * Reine Änderungssignale gibt es nicht: Eine Tatsache ist ein Ereignis des Katalogs. `tests/lint/kanalklassen.test.ts`
 * prüft jeden Kanal.
 */
export const CHANNEL_ROLES = ['state', 'stream', 'command'] as const

type ChannelRole = (typeof CHANNEL_ROLES)[number]

/** Die Klasse, die `event()` verlangt. */
interface Role {
  readonly role: ChannelRole
}

export interface EventEntry<T> {
  readonly kind: 'event'
  readonly channel: string
  readonly value: v.GenericSchema<unknown, T>
  /** Die Klasse des Kanals; bei Ereignissen des Katalogs (`coreEvent`) keine, sie sind Tatsachen. */
  readonly role: ChannelRole | undefined
  /** Das Feld, nach dem der Client zuordnet; siehe `KeyedEventEntry`. */
  readonly key: string | undefined
  /**
   * Die Arten von Verbindungen, die das Ereignis bekommen dürfen; siehe
   * `Clients`. Ohne Angabe nur Fenster. Die Ereignisse des Katalogs
   * (`./events`, erweiterungen/14) nennen alle Arten.
   */
  readonly clients: readonly ClientKind[]
}

/**
 * Ein Ereignis mit Schlüssel, etwa je Session: Der Client ordnet es nach dem
 * Feld `key` des Werts zu. Die Oberfläche meldet sich je Wert dieses Felds an
 * (`onData(sessionId, …)`), und je Wert gilt nur die letzte Anmeldung; ohne
 * Wert bekommt sie jedes Ereignis.
 */
interface KeyedEventEntry<T, Key extends string> extends EventEntry<T> {
  readonly key: Key
}

/** Ein Eintrag des Vertrags, gleich welcher Art. */
export type Entry = RequestEntry<v.GenericSchema, unknown> | MessageEntry<v.GenericSchema> | EventEntry<unknown>

export function request<In extends v.GenericSchema, Out extends v.GenericSchema, Kind extends ClientKind = 'window'>(
  channel: string,
  spec: { in: In; out: Out } & Access & Clients<Kind>
): RequestEntry<In, v.InferOutput<Out>, Kind> {
  const clients = clientsOf(spec)
  return { kind: 'request', channel, input: spec.in, output: spec.out, reads: spec.reads ?? false, clients }
}

export function message<In extends v.GenericSchema, Kind extends ClientKind = 'window'>(
  channel: string,
  spec: { in: In } & Access & Clients<Kind>
): MessageEntry<In, Kind> {
  return { kind: 'message', channel, input: spec.in, reads: spec.reads ?? false, clients: clientsOf(spec) }
}

/** Die Felder eines Werts, die Text sind: Nur nach ihnen kann der Client zuordnen. */
type TextKeys<T> = { [K in keyof T]-?: T[K] extends string ? K : never }[keyof T] & string

export function event<S extends v.GenericSchema>(
  channel: string,
  value: S,
  options: Role & Clients<ClientKind>
): EventEntry<v.InferOutput<S>>
export function event<S extends v.GenericSchema, Key extends TextKeys<v.InferOutput<S>>>(
  channel: string,
  value: S,
  options: Role & { key: Key }
): KeyedEventEntry<v.InferOutput<S>, Key>
export function event(
  channel: string,
  value: v.GenericSchema,
  options: Role & { key?: string } & Clients<ClientKind>
): EventEntry<unknown> {
  return { kind: 'event', channel, value, key: options.key, clients: clientsOf(options), role: options.role }
}

export type OutputOf<E> = E extends RequestEntry<v.GenericSchema, infer Out> ? Out : never

export type ValueOf<E> = E extends EventEntry<infer T> ? T : never

/** Jeder Eintrag eines Vertrags aus Bereichen, flach. */
export function entriesOf(contract: Readonly<Record<string, Readonly<Record<string, Entry>>>>): Entry[] {
  return Object.values(contract).flatMap((area) => Object.values(area))
}

/**
 * Was der Hauptprozess schickt, gegen das Schema des Eintrags: `undefined`,
 * wenn es passt, sonst die Stellen, die nicht passen. Ohne den Wert selbst:
 * Die Meldung kann ins Protokoll gehen, und ein Wert kann Inhalt sein.
 */
export function outgoingProblem(
  entry: RequestEntry<v.GenericSchema, unknown> | EventEntry<unknown>,
  value: unknown
): string | undefined {
  const schema = entry.kind === 'request' ? entry.output : entry.value
  const result = v.safeParse(schema, value)
  if (result.success) return undefined
  const issues = result.issues.map((item) => `${v.getDotPath(item) ?? 'Wert'}: erwartet ${item.expected ?? item.type}`)
  return `${entry.kind === 'request' ? 'Ergebnis' : 'Ereignis'} ${entry.channel} passt nicht zum Vertrag: ${issues.join('; ')}`
}

/** Objekte flach und ohne Herkunft (Interface, Schnittmenge), damit nur der Aufbau zählt. */
type Plain<T> = T extends Uint8Array ? T : T extends object ? { [K in keyof T]: Plain<T[K]> } : T

/** Genau gleich, nicht nur zuweisbar: Auch ein optionales Feld, das einer Seite fehlt, zählt. */
type Same<A, B> = (<G>() => G extends Plain<A> ? 1 : 2) extends <G>() => G extends Plain<B> ? 1 : 2 ? true : false

/** Ein Objekt, aber keine Liste und keine Bytes: Nur bei ihm lohnt der Blick in die Felder. */
type Fields<T> = T extends Uint8Array | readonly unknown[] ? never : T extends object ? T : never

/**
 * Die Felder, in denen sich Schema und Typ unterscheiden, als Pfad (`exit.code`),
 * bis zur Tiefe drei. Wo kein Feld zu nennen ist (Liste, Vereinigung), `(Wert)`.
 */
type Mismatch<A, B, Depth extends unknown[] = []> = [Fields<A>] extends [never]
  ? '(Wert)'
  : [Fields<B>] extends [never]
    ? '(Wert)'
    : {
        [K in keyof A | keyof B]-?: K extends keyof A
          ? K extends keyof B
            ? Same<A[K], B[K]> extends true
              ? never
              : Depth['length'] extends 3
                ? K & string
                : FieldPath<K & string, Mismatch<A[K], B[K], [...Depth, unknown]>>
            : K & string
          : K & string
      }[keyof A | keyof B]

/** `feld.unterfeld`, oder nur `feld`, wenn darunter nichts zu nennen ist. */
type FieldPath<K extends string, Below extends string> = Below extends '(Wert)' ? K : `${K}.${Below}`

/** Was der Übersetzer meldet, wenn Schema und Typ auseinandergehen: die Felder, nicht nur „passt nicht“. */
type Mismatched<Path extends string> = {
  readonly 'Schema und Typ unterscheiden sich in': [Path] extends [never] ? '(Wert)' : Path
}

/**
 * Ein Schema für einen Typ, der schon in `src/shared` steht. Der Übersetzer
 * prüft, dass es genau diesen Typ beschreibt, kein Feld mehr und keins weniger:
 * `schemaOf<Session>()(v.object({ … }))`. Weicht es ab, nennt die Meldung die
 * Felder: `Property '"Schema und Typ unterscheiden sich in"' is missing … "exit.code"`.
 */
export function schemaOf<T>() {
  return <S extends v.GenericSchema>(
    schema: S & (Same<v.InferOutput<S>, T> extends true ? unknown : Mismatched<Mismatch<v.InferOutput<S>, T>>)
  ): S => schema
}

/** Ohne Eingabe kein Argument, bei optionaler Eingabe ein optionales. */
type Arguments<In extends v.GenericSchema> = [v.InferInput<In>] extends [undefined]
  ? []
  : undefined extends v.InferInput<In>
    ? [input?: v.InferInput<In>]
    : [input: v.InferInput<In>]

/** Anmeldung an ein Ereignis; gibt das Abmelden zurück. */
type Subscribe<T> = (listener: (value: T) => void) => () => void

/**
 * Ein Ereignis mit Schlüssel hat zwei Formen: je Wert des Schlüssels, wobei je
 * Wert nur die letzte Anmeldung gilt (`onData(sessionId, …)`), und für jedes
 * Ereignis (`onExit(…)`, etwa für einen Store, der alle Terminals kennt).
 */
type Listener<E extends EventEntry<unknown>, T> = E['key'] extends string
  ? {
      (key: string, listener: (value: T) => void): () => void
      (listener: (value: T) => void): () => void
    }
  : Subscribe<T>

type Call<E> =
  E extends RequestEntry<infer In, infer Out>
    ? (...input: Arguments<In>) => Promise<Out>
    : E extends MessageEntry<infer In>
      ? (...input: Arguments<In>) => void
      : E extends EventEntry<infer T>
        ? Listener<E, T>
        : never

/** Der Name eines Eintrags in der API: Ereignisse als `on…`. */
type NameOf<C, K extends keyof C & string> = C[K] extends EventEntry<unknown> ? `on${Capitalize<K>}` : K

/**
 * Was die Oberfläche von einem Bereich sieht: Anfragen und Nachrichten unter
 * ihrem Namen, Ereignisse als `on…`, je Schlüssel mit dem Wert des Schlüssels
 * davor (`onData(sessionId, listener)`). Eine Anmeldung gibt eine Funktion zum
 * Abmelden zurück.
 */
export type ApiOf<C> = {
  readonly [K in keyof C & string as NameOf<C, K>]: Call<C[K]>
}

/** Der Name eines Eintrags in der API, zur Laufzeit wie `NameOf`. */
export function nameOf(name: string, entry: Entry): string {
  return entry.kind === 'event' ? `on${name.charAt(0).toUpperCase()}${name.slice(1)}` : name
}
