/**
 * Der Verlauf je Tag (kosten/06, 07): Höhe der neutralen Balken, was jeder Balken ansagt,
 * die Zeile über den Balken, die Achse und die Tasten (Pfeile, Pos1, Ende, Esc).
 */
import { m } from '../composables/use-i18n'
import { amountWithBasis, formatAmount, formatDay, formatTokens, type CostAmount } from './format'
import { rangeSpan, type CostRange } from './range'

/** Ein Kalendertag `JJJJ-MM-TT` mit geschätztem Betrag und Tokens; `tokensWithoutPrice` davon ohne Preis. */
export interface CostDay {
  day: string
  amount: CostAmount
  tokens: number
  tokensWithoutPrice?: number
}

/** Was die Balken messen. */
export type DayMeasure = 'amount' | 'tokens'

/** Ein Tag mit Wert bleibt sichtbar, auch neben einem viel höheren. */
const MIN_RATIO = 0.02

function dayValue(day: CostDay, measure: DayMeasure): number {
  if (measure === 'tokens') return day.tokens
  return day.amount.kind === 'unknown' ? 0 : day.amount.usd
}

/** Die Höhe je Balken zwischen 0 und 1, gemessen am höchsten Tag. */
export function barRatios(days: readonly CostDay[], measure: DayMeasure): number[] {
  const values = days.map((day) => dayValue(day, measure))
  const max = Math.max(0, ...values)
  if (max <= 0) return values.map(() => 0)
  return values.map((value) => (value > 0 ? Math.max(MIN_RATIO, value / max) : 0))
}

export function hasTokens(days: readonly CostDay[]): boolean {
  return days.some((day) => day.tokens > 0)
}

function tokensText(count: number): string {
  return `${formatTokens(count)} ${m().costs.figures.tokens}`
}

/** Der Name eines Balkens: Tag, Betrag und Tokens, Tokens ohne Preis dazu. */
export function barName(day: CostDay): string {
  const words = m().costs.history
  const date = formatDay(day.day, 'weekday')
  if (day.tokens <= 0) return words.noTokens(date)
  const name = words.day(date, amountWithBasis(day.amount, 'estimated'), formatTokens(day.tokens))
  const withoutPrice = day.tokensWithoutPrice ?? 0
  return withoutPrice > 0 && day.amount.kind !== 'unknown'
    ? `${name}, ${words.withoutPrice(formatTokens(withoutPrice))}`
    : name
}

/** Der Name der Gruppe: was gemessen wird und über welchen Zeitraum. */
export function historyLabel(measure: DayMeasure, range: CostRange): string {
  return m().costs.history.label[measure](rangeSpan(range))
}

/** Die Zeile über den Balken: der gezeigte Tag, sonst der höchste. */
export function historyReading(days: readonly CostDay[], measure: DayMeasure, index: number | undefined): string {
  const shown = index === undefined ? undefined : days[index]
  if (shown) return barName(shown)
  const ratios = barRatios(days, measure)
  const peak = ratios.indexOf(1)
  const top = days[peak]
  if (!top) return m().costs.history.unknownOnly
  const value = measure === 'tokens' ? tokensText(top.tokens) : formatAmount(top.amount)
  return m().costs.history.peak(formatDay(top.day, 'short'), value)
}

/** Welche Tage die Achse beschriftet: erster, mittlerer (ab fünf Tagen) und letzter. */
export function axisIndices(count: number): number[] {
  if (count <= 0) return []
  if (count === 1) return [0]
  return count > 4 ? [0, Math.floor((count - 1) / 2), count - 1] : [0, count - 1]
}

const MOVES: Record<string, (index: number, last: number) => number> = {
  ArrowRight: (index, last) => Math.min(last, index + 1),
  ArrowLeft: (index) => Math.max(0, index - 1),
  Home: () => 0,
  End: (_index, last) => last
}

/**
 * Der Tag, zu dem eine Taste führt; `null` hebt die Auswahl auf (Esc, nur wenn es eine gibt),
 * `undefined` heißt, die Taste gehört nicht dazu.
 */
export function dayKeyMove(key: string, index: number, count: number, selected: boolean): number | null | undefined {
  if (key === 'Escape') return selected ? null : undefined
  const move = MOVES[key]
  return move && count > 0 ? move(index, count - 1) : undefined
}

/** Ein Kalendertag in Millisekunden (UTC, ohne Zeitumstellung). */
export const DAY_MS = 86_400_000

/** Die letzten `count` Kalendertage bis `today` (`JJJJ-MM-TT`), ältester zuerst. */
export function lastDays(today: string, count: number): string[] {
  const end = Date.parse(`${today}T00:00:00Z`)
  if (Number.isNaN(end)) return []
  return Array.from({ length: Math.max(0, count) }, (_, index) =>
    new Date(end - (count - 1 - index) * DAY_MS).toISOString().slice(0, 10)
  )
}

/** Je Tag der Wert aus `known`, ein Tag ohne Wert mit null Tokens. */
export function fillDays(days: readonly string[], known: readonly CostDay[]): CostDay[] {
  const byDay = new Map(known.map((entry) => [entry.day, entry]))
  return days.map((day) => byDay.get(day) ?? { day, amount: { kind: 'known', usd: 0 }, tokens: 0 })
}
