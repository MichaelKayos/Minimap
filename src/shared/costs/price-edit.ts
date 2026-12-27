/**
 * Eigene Preise ändern (kosten/08): Der Dialog „Preise konfigurieren“ schickt nur die
 * geänderten Preise je Modell (`set`) und die Modelle, deren eigene Werte zurückgehen
 * (`reset`, „Eingebaute Werte“). `editPrices` wendet das auf den Inhalt von
 * `prices.json` an (Format in `price-file.ts`):
 *
 * - IDs schreibt es wie `modelKey`; andere Schreibweisen desselben Modells gehen in
 *   dem einen Eintrag auf.
 * - Ein Wert gleich dem eingebauten fällt weg, er kommt ja aus der Tabelle; bleibt
 *   kein Preis und kein Provider, fällt der Eintrag weg.
 * - Übrige Felder eines Eintrags (`provider`, `asOf`, `webSearchPer1k`) und andere
 *   Schlüssel der Datei bleiben.
 * - Ein Eintrag, den `readPriceFile` nicht annähme (etwa ein neues Modell ohne alle
 *   fünf Preise), lässt die ganze Änderung scheitern: `{ reason: 'invalid' }`.
 */
import { asObject, isRecord } from '../util/as-object'
import { findPrice, modelKey } from './estimate'
import { readPriceFile } from './price-file'
import { BUILT_IN_PRICES, PRICE_PROVIDERS, type ModelPrices, type PriceProvider } from './prices'

/** Die fünf Preise der Tokens, in der Folge der Spalten des Dialogs. */
export const TOKEN_PRICE_KINDS = ['input', 'output', 'cacheWrite5m', 'cacheWrite1h', 'cacheRead'] as const
export type TokenPriceKind = (typeof TOKEN_PRICE_KINDS)[number]
export type TokenPrices = Pick<ModelPrices, TokenPriceKind>

export interface PriceEdit {
  set: { model: string; prices: Partial<TokenPrices> }[]
  reset: string[]
}

/** So viele Modelle darf eine Änderung höchstens nennen. */
export const PRICE_EDIT_MAX = 200

/** Die eingebauten Preise eines Modells für einen Eintrag mit diesem Provider (ohne Angabe: Anthropic). */
export function builtInPricesOf(model: string, provider?: PriceProvider): ModelPrices | undefined {
  return findPrice({ own: [], builtIn: BUILT_IN_PRICES }, model, provider ?? 'anthropic')?.prices
}

const providerOf = (entry: Record<string, unknown>): PriceProvider | undefined =>
  PRICE_PROVIDERS.find((provider) => provider === entry['provider'])

/** Die Einträge ohne die Schreibweisen von `key`; dazu der bisherige Eintrag (der unter `key` zuerst). */
function withoutModel(models: Record<string, unknown>, key: string) {
  const rest: Record<string, unknown> = {}
  const found: Record<string, unknown>[] = []
  for (const [id, raw] of Object.entries(models)) {
    if (modelKey(id) !== key) rest[id] = raw
    else if (isRecord(raw)) found[id === key ? 'unshift' : 'push'](raw)
  }
  return { rest, entry: { ...found[0] } }
}

/** Der Eintrag nach der Änderung; `undefined`, wenn nichts Eigenes bleibt. */
function changedEntry(entry: Record<string, unknown>, key: string, prices: Partial<TokenPrices>) {
  const next: Record<string, unknown> = { ...entry, ...prices }
  const base = builtInPricesOf(key, providerOf(next))
  for (const kind of TOKEN_PRICE_KINDS) if (base && next[kind] === base[kind]) delete next[kind]
  const own = [...TOKEN_PRICE_KINDS, 'webSearchPer1k', 'provider'].some((field) => next[field] !== undefined)
  return own ? next : undefined
}

export function editPrices(
  stored: unknown,
  edit: PriceEdit
): { content: Record<string, unknown> } | { reason: 'invalid' } {
  const content = asObject(stored)
  let models: Record<string, unknown> = isRecord(content['models']) ? { ...content['models'] } : {}
  for (const model of edit.reset) models = withoutModel(models, modelKey(model)).rest
  for (const { model, prices } of edit.set) {
    const key = modelKey(model)
    if (!key) return { reason: 'invalid' }
    const { rest, entry } = withoutModel(models, key)
    const next = changedEntry(entry, key, prices)
    if (next && readPriceFile({ models: { [key]: next } }).invalid) return { reason: 'invalid' }
    models = next ? { ...rest, [key]: next } : rest
  }
  return { content: { ...content, models } }
}
