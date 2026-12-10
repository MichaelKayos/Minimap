/**
 * Bausteine des Vertrags zwischen Oberfläche und Hauptprozess. Ein Eintrag
 * nennt Kanal, Eingabe und Ergebnis, jedes als Schema aus Valibot; die Typen
 * kommen aus den Schemas. Was wo geprüft wird, steht in
 * docs/adr/0014-ausgaben-und-ereignisse-als-schemas.md: die Eingabe im Router,
 * Ergebnis und Ereignis im Fake-Transport und im Entwicklungs-Build.
 *
 * - `request`: Die Oberfläche fragt und wartet auf ein Ergebnis (`invoke`).
 * - `message`: Die Oberfläche schickt, ohne zu warten (`send`).
 * - `event`: Der Hauptprozess meldet der Oberfläche etwas.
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

export interface RequestEntry<In extends v.GenericSchema, Out> {
  readonly kind: 'request'
  readonly channel: string
  readonly input: In
  readonly output: v.GenericSchema<unknown, Out>
}

export interface MessageEntry<In extends v.GenericSchema> {
  readonly kind: 'message'
  readonly channel: string
  readonly input: In
}

export interface EventEntry<T> {
  readonly kind: 'event'
  readonly channel: string
  readonly value: v.GenericSchema<unknown, T>
}

export function request<In extends v.GenericSchema, Out extends v.GenericSchema>(
  channel: string,
  spec: { in: In; out: Out }
): RequestEntry<In, v.InferOutput<Out>> {
  return { kind: 'request', channel, input: spec.in, output: spec.out }
}

export function message<In extends v.GenericSchema>(channel: string, spec: { in: In }): MessageEntry<In> {
  return { kind: 'message', channel, input: spec.in }
}

export function event<S extends v.GenericSchema>(channel: string, value: S): EventEntry<v.InferOutput<S>> {
  return { kind: 'event', channel, value }
}

export type OutputOf<E> = E extends RequestEntry<v.GenericSchema, infer Out> ? Out : never

export type ValueOf<E> = E extends EventEntry<infer T> ? T : never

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

/**
 * Ein Schema für einen Typ, der schon in `src/shared` steht. Der Übersetzer
 * prüft, dass es genau diesen Typ beschreibt, kein Feld mehr und keins weniger:
 * `schemaOf<Session>()(v.object({ … }))`.
 */
export function schemaOf<T>() {
  return <S extends v.GenericSchema>(
    schema: S & (Same<v.InferOutput<S>, T> extends true ? unknown : { readonly passtNicht: T })
  ): S => schema
}

/** Ohne Eingabe kein Argument, bei optionaler Eingabe ein optionales. */
type Arguments<In extends v.GenericSchema> = [v.InferInput<In>] extends [undefined]
  ? []
  : undefined extends v.InferInput<In>
    ? [input?: v.InferInput<In>]
    : [input: v.InferInput<In>]

type Call<E> =
  E extends RequestEntry<infer In, infer Out>
    ? (...input: Arguments<In>) => Promise<Out>
    : E extends MessageEntry<infer In>
      ? (...input: Arguments<In>) => void
      : E extends EventEntry<infer T>
        ? (listener: (value: T) => void) => () => void
        : never

/**
 * Was die Oberfläche von einem Bereich sieht: Anfragen und Nachrichten unter
 * ihrem Namen, Ereignisse als `on…`. Eine Anmeldung gibt eine Funktion zum
 * Abmelden zurück.
 */
export type ApiOf<C> = {
  readonly [K in keyof C & string as C[K] extends EventEntry<unknown> ? `on${Capitalize<K>}` : K]: Call<C[K]>
}
