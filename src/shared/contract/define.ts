/**
 * Bausteine des Vertrags zwischen Oberfläche und Hauptprozess. Ein Eintrag
 * nennt Kanal, Eingabe und Ergebnis. Geprüft wird nur, was die Oberfläche
 * schickt (docs/adr/0002-valibot-fuer-den-ipc-vertrag.md); Ergebnis und
 * Ereignis sind nur ein Typ.
 *
 * - `request`: Die Oberfläche fragt und wartet auf ein Ergebnis (`invoke`).
 * - `message`: Die Oberfläche schickt, ohne zu warten (`send`).
 * - `event`: Der Hauptprozess meldet der Oberfläche etwas.
 */
import * as v from 'valibot'

/** Trägt nur einen Typ, keinen Wert. */
export interface Phantom<T> {
  readonly __type?: T
}

export function type<T>(): Phantom<T> {
  return {}
}

/** Für Anfragen ohne Eingabe. */
export const none = v.undefined()

export interface RequestEntry<In extends v.GenericSchema, Out> {
  readonly kind: 'request'
  readonly channel: string
  readonly input: In
  readonly output: Phantom<Out>
}

export interface MessageEntry<In extends v.GenericSchema> {
  readonly kind: 'message'
  readonly channel: string
  readonly input: In
}

export interface EventEntry<T> {
  readonly kind: 'event'
  readonly channel: string
  readonly value: Phantom<T>
}

export function request<In extends v.GenericSchema, Out>(
  channel: string,
  spec: { in: In; out: Phantom<Out> }
): RequestEntry<In, Out> {
  return { kind: 'request', channel, input: spec.in, output: spec.out }
}

export function message<In extends v.GenericSchema>(channel: string, spec: { in: In }): MessageEntry<In> {
  return { kind: 'message', channel, input: spec.in }
}

export function event<T>(channel: string, value: Phantom<T>): EventEntry<T> {
  return { kind: 'event', channel, value }
}

/** Was die Oberfläche übergibt. */
export type InputOf<E> = E extends RequestEntry<infer In, unknown>
  ? v.InferInput<In>
  : E extends MessageEntry<infer In>
    ? v.InferInput<In>
    : never

export type OutputOf<E> = E extends RequestEntry<v.GenericSchema, infer Out> ? Out : never

export type ValueOf<E> = E extends EventEntry<infer T> ? T : never

/** Ohne Eingabe kein Argument, bei optionaler Eingabe ein optionales. */
type Arguments<In extends v.GenericSchema> = [v.InferInput<In>] extends [undefined]
  ? []
  : undefined extends v.InferInput<In>
    ? [input?: v.InferInput<In>]
    : [input: v.InferInput<In>]

type Call<E> = E extends RequestEntry<infer In, infer Out>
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
