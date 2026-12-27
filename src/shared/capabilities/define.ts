/**
 * Wie eine Fähigkeit des Kerns aussieht (erweiterungen/26): Name, Seite (Haupt, Renderer oder beide), Regel („ein
 * Anbieter“ oder „viele“) und Schnittstelle. Jede Methode antwortet mit einem Ergebnis statt einer Ausnahme
 * (`docs/architecture.md`): einem Wert oder einem Grund aus ihrer geschlossenen Menge; `unavailable` hat jede (kein
 * Anbieter erreichbar, Start gescheitert, Antwort ungültig). Ein- und Ausgabe haben Valibot-Schemas, damit ein
 * Anbieter auch außerhalb des Prozesses laufen kann (Q12, erweiterungen/35).
 *
 * Methoden mit `sync: true` antworten ohne Promise; das geht nur im Prozess (Renderer, Kern), weil Leser sie reaktiv
 * rufen. Komponenten (nur Renderer) sind Daten des Rahmens (`object`), keine Funktionen, und fallen nicht unter die
 * Regel der Ergebnisse.
 *
 * Ohne Node und Vue.
 */
import type * as v from 'valibot'
import type { Refused } from '../file-problem'
import type { CapabilityName } from './names'

/** Wert oder Grund aus der geschlossenen Menge der Fähigkeit; `unavailable` hat jede. */
type CapabilityResult<T, R extends string = never> = { readonly value: T } | Refused<R | 'unavailable'>

export interface MethodSpec<
  I extends v.GenericSchema = v.GenericSchema,
  O extends v.GenericSchema = v.GenericSchema,
  R extends string = string,
  Sync extends boolean = boolean
> {
  /** `v.undefined()`: die Methode nimmt kein Argument. */
  readonly input: I
  /** Nur der Wert; Grund und Hülle setzt `CapabilityResult`. */
  readonly output: O
  readonly reasons: readonly R[]
  readonly sync: Sync
  /**
   * Die Methode schreibt (erweiterungen/35): Scheitert sie, nachdem ihr Code begann (Wurf, abgelehntes Promise,
   * ungültige Antwort), oder läuft die Frist ab bzw. stürzt der Erweiterungs-Host ab, *nachdem* der Aufruf ihn
   * erreichte, ist das `maybe` (vielleicht geschrieben) statt `unavailable`, damit nichts doppelt kommt.
   */
  readonly writes?: { readonly maybe: R }
}

/** Eine Seite der Fähigkeit: Methoden und, nur im Renderer, Komponenten an Stellen des Rahmens. */
export interface CapabilitySide {
  readonly methods: Readonly<Record<string, MethodSpec>>
  readonly components?: readonly string[]
}

export interface CapabilitySpec<N extends CapabilityName = CapabilityName> {
  readonly name: N
  /** `one`: der erste Anbieter in der Folge der Liste gilt, die übrigen „stehen zurück“; `many`: alle. */
  readonly rule: 'one' | 'many'
  readonly main?: CapabilitySide
  readonly renderer?: CapabilitySide
}

export const method = <
  const I extends v.GenericSchema,
  const O extends v.GenericSchema,
  const R extends string = never,
  const Sync extends boolean = false
>(
  spec: MethodSpec<I, O, R, Sync>
): MethodSpec<I, O, R, Sync> => spec

export const defineCapability = <const N extends CapabilityName, const S extends CapabilitySpec<N>>(spec: S): S => spec

/** Die Funktion zu einer Methode: Argument nach dem Schema, Antwort als Ergebnis, synchron oder als Promise. */
type MethodFn<M> =
  M extends MethodSpec<infer I, infer O, infer R, infer Sync>
    ? (
        ...input: undefined extends v.InferOutput<I> ? [] : [input: v.InferOutput<I>]
      ) => Sync extends true ? CapabilityResult<v.InferOutput<O>, R> : Promise<CapabilityResult<v.InferOutput<O>, R>>
    : never

/** Die Umsetzung einer Seite: je Methode ihre Funktion, je Komponente ein `object`. */
export type SideImpl<S> = S extends CapabilitySide
  ? { readonly [K in keyof S['methods']]: MethodFn<S['methods'][K]> } & {
      readonly [K in NonNullable<S['components']>[number]]: object
    }
  : never
