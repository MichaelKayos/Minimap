/**
 * Der Dialog „Preise konfigurieren“ (kosten/08) ohne DOM: Zeilen je Modell, Lesen der
 * Felder (Komma und Punkt als Dezimalzeichen), Prüfung und die Änderung für
 * `costs.setPrices`.
 *
 * Die Felder zeigen beim Öffnen die geltenden Preise (eigene, sonst eingebaute). Ein
 * leeres Feld eines Modells mit eingebautem Preis gilt als eingebauter Wert; ein Modell
 * ohne eingebauten Preis braucht alle fünf oder keinen. Geschickt werden nur Felder,
 * deren Wert anders ist als beim Öffnen; gilt danach überall der eingebaute Wert, geht
 * das Modell zurück („Eingebaute Werte“).
 */
import { modelKey } from '../../../shared/costs/estimate'
import {
  builtInPricesOf,
  TOKEN_PRICE_KINDS,
  type PriceEdit,
  type TokenPriceKind,
  type TokenPrices
} from '../../../shared/costs/price-edit'
import { BUILT_IN_PRICES, type PriceEntry } from '../../../shared/costs/prices'
import { currentLocale } from '../composables/use-i18n'

export interface PriceRow {
  model: string
  /** Die eingebauten Preise für diesen Eintrag; fehlen sie, braucht die Zeile alle fünf. */
  builtIn?: TokenPrices
  /** Die geltenden Preise beim Öffnen; ohne: Preis unbekannt. */
  initial?: TokenPrices
  /** Es gibt eigene Werte in `prices.json`. */
  own: boolean
}

/** Die Texte der Felder je Modell und Art. */
export type PriceDraft = Record<string, Record<TokenPriceKind, string>>

export type PriceField = `${string}:${TokenPriceKind}`
export const fieldOf = (model: string, kind: TokenPriceKind): PriceField => `${model}:${kind}`

type ParsedPrice = { value: number } | { reason: 'empty' | 'not-a-number' | 'negative' }

/** Eine Zahl ab 0, mit Komma oder Punkt als Dezimalzeichen, ohne Tausendertrennung. */
export function parsePrice(text: string): ParsedPrice {
  const raw = text.trim().replace(/\s/g, '')
  if (raw === '') return { reason: 'empty' }
  if (!/^[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(raw)) return { reason: 'not-a-number' }
  const value = Number(raw.replace(',', '.'))
  return value < 0 ? { reason: 'negative' } : { value: value === 0 ? 0 : value }
}

/** Ein Preis im Feld, in der Sprache der App, ohne Tausendertrennung. */
export function formatPrice(value: number | undefined): string {
  if (value === undefined) return ''
  return new Intl.NumberFormat(currentLocale(), { useGrouping: false, maximumFractionDigits: 6 }).format(value)
}

const tokenPrices = (prices: TokenPrices): TokenPrices =>
  Object.fromEntries(TOKEN_PRICE_KINDS.map((kind) => [kind, prices[kind]])) as TokenPrices

/**
 * Erst die eingebauten Modelle in der Folge der Tabelle, dann eigene, dann die Modelle ohne Preis aus den Kosten
 * (`unpriced`), dann das gesuchte; jedes einmal, ohne Preis als „Preis unbekannt“.
 */
export function priceRows(own: readonly PriceEntry[], wanted?: string, unpriced: readonly string[] = []): PriceRow[] {
  const rows = new Map<string, PriceRow>()
  for (const { model, prices } of BUILT_IN_PRICES)
    rows.set(model, { model, builtIn: tokenPrices(prices), initial: tokenPrices(prices), own: false })
  for (const { model, provider, prices } of own) {
    const builtIn = builtInPricesOf(model, provider)
    rows.set(model, {
      model,
      ...(builtIn && { builtIn: tokenPrices(builtIn) }),
      initial: tokenPrices(prices),
      own: true
    })
  }
  for (const model of [...unpriced, ...(wanted === undefined ? [] : [wanted])]) {
    const key = modelKey(model)
    if (key && !rows.has(key)) rows.set(key, { model: key, own: false })
  }
  return [...rows.values()]
}

export function draftOf(rows: readonly PriceRow[]): PriceDraft {
  return Object.fromEntries(rows.map((row) => [row.model, builtInDraft(row, row.initial)]))
}

/** Die Felder einer Zeile mit diesen Preisen; „Eingebaute Werte“ nimmt die eingebauten (oder leere). */
export function builtInDraft(row: PriceRow, prices = row.builtIn): Record<TokenPriceKind, string> {
  return Object.fromEntries(TOKEN_PRICE_KINDS.map((kind) => [kind, formatPrice(prices?.[kind])])) as Record<
    TokenPriceKind,
    string
  >
}

interface PriceCheck {
  /** Felder mit falscher Zahl und leere Felder halb ausgefüllter Zeilen. */
  invalid: ReadonlySet<PriceField>
  /** So viele Felder enthalten keine gültige Zahl. */
  wrongNumbers: number
  /** Modelle, denen Werte fehlen. */
  partial: string[]
  edit: PriceEdit
}

/** Der Wert eines Felds: eingegeben, leer der eingebaute, sonst keiner. */
function valuesOf(row: PriceRow, fields: Record<TokenPriceKind, string>) {
  return TOKEN_PRICE_KINDS.map((kind) => {
    const parsed = parsePrice(fields[kind])
    return {
      kind,
      wrong: 'reason' in parsed && parsed.reason !== 'empty',
      value: 'value' in parsed ? parsed.value : row.builtIn?.[kind]
    }
  })
}

type RowChange = { set: Partial<TokenPrices> } | { reset: true } | undefined

/** Was eine gültige Zeile ändert: nichts, einzelne Preise oder zurück zu den eingebauten. */
function rowChange(row: PriceRow, values: ReturnType<typeof valuesOf>): RowChange {
  if (values.every(({ kind, value }) => value === row.builtIn?.[kind])) return row.own ? { reset: true } : undefined
  const set: Partial<TokenPrices> = {}
  for (const { kind, value } of values) if (value !== undefined && value !== row.initial?.[kind]) set[kind] = value
  return Object.keys(set).length > 0 ? { set } : undefined
}

/** Die falschen und, in einer halb ausgefüllten Zeile, die leeren Felder; ohne beide die Änderung. */
function checkRow(row: PriceRow, fields: Record<TokenPriceKind, string>) {
  const values = valuesOf(row, fields)
  const wrong = values.filter((one) => one.wrong).map(({ kind }) => kind)
  const missing = values.filter(({ value }) => value === undefined).map(({ kind }) => kind)
  const partial = missing.length > 0 && missing.length < values.length
  const change = wrong.length === 0 && !partial ? rowChange(row, values) : undefined
  return { wrong, missing: partial ? missing : [], change }
}

export function checkPrices(rows: readonly PriceRow[], draft: PriceDraft): PriceCheck {
  const check: PriceCheck = { invalid: new Set(), wrongNumbers: 0, partial: [], edit: { set: [], reset: [] } }
  const invalid = new Set<PriceField>()
  for (const row of rows) {
    const { wrong, missing, change } = checkRow(row, draft[row.model] ?? builtInDraft(row))
    for (const kind of [...wrong, ...missing]) invalid.add(fieldOf(row.model, kind))
    check.wrongNumbers += wrong.length
    if (missing.length > 0) check.partial.push(row.model)
    if (change && 'reset' in change) check.edit.reset.push(row.model)
    else if (change) check.edit.set.push({ model: row.model, prices: change.set })
  }
  return { ...check, invalid }
}

/** Ein Feld weicht von der eingebauten Tabelle ab (oder das Modell hat keinen eingebauten Preis). */
export function isOwnValue(row: PriceRow, kind: TokenPriceKind, text: string): boolean {
  const parsed = parsePrice(text)
  if (!('value' in parsed)) return false
  return parsed.value !== row.builtIn?.[kind]
}

export const hasChanges = (edit: PriceEdit): boolean => edit.set.length > 0 || edit.reset.length > 0

/** „Eingebaute Werte“ ändert etwas: Ein Feld zeigt etwas anderes als die eingebaute Tabelle. */
export function canReset(row: PriceRow, fields: Record<TokenPriceKind, string>): boolean {
  const builtIn = builtInDraft(row)
  return TOKEN_PRICE_KINDS.some((kind) => fields[kind].trim() !== '' && fields[kind] !== builtIn[kind])
}
