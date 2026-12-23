/**
 * Die Teile der Kern-Erweiterungen je Prozess als Satz nach `id` (erweiterungen/19, Kriterium 6): `mainPlugins` und
 * `rendererPlugins` nennen je Erweiterung ihren Teil unter ihrer `id`, die Folge gibt allein `corePlugins`. Fehlt ein
 * Teil oder steht einer zu viel, scheitert `satisfies` (je Prozess ein Alias über diesen Kern, weil TS keine
 * höherstufigen Typen hat); doppelt geschrieben scheitert das Literal (TS1117). Eine andere Folge im Literal ändert
 * nichts.
 */

/** Was eine Liste von Erweiterungen hier braucht: ihre `id`. */
type Identified = { readonly id: string }

/** Die `id`s der Liste: die Schlüssel des Satzes; den Typ des Teils je Schlüssel gibt der Prozess. */
export type IdsOf<L extends readonly Identified[]> = L[number]['id']

/** Die Teile des Satzes `S` in der Folge von `L`, mit ihren genauen Typen (ein Tupel wie `L`). */
type InPluginOrder<L extends readonly Identified[], S> = {
  readonly [I in keyof L]: L[I] extends { readonly id: infer Id } ? (Id extends keyof S ? S[Id] : never) : never
}

/**
 * Die Teile des Satzes in der Folge der Liste (`corePlugins`): Wer die Folge liest, liest sie hier. Fehlt zur Laufzeit
 * ein Teil, obwohl der Typ ihn verlangt (eine Liste, die ein Test mit eigener Probe ersetzt), fällt er weg, statt als
 * `undefined` in der Folge zu stehen.
 */
export function inPluginOrder<const L extends readonly Identified[], S extends { readonly [K in IdsOf<L>]: unknown }>(
  list: L,
  byId: S
): InPluginOrder<L, S> {
  return list.flatMap(({ id }) => (Object.hasOwn(byId, id) ? [byId[id as IdsOf<L>]] : [])) as InPluginOrder<L, S>
}
