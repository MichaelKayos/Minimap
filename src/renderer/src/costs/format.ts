/**
 * Formate der Kostenseiten (kosten/06, 07) in der Sprache der App: Beträge in USD, ohne je einen
 * unbekannten Preis als 0,00 $ zu zeigen, Tokens kurz, Dauern, Anteile und Kalendertage.
 * Je Sprache werden die `Intl`-Formate einmal angelegt.
 */
import { currentLocale, m } from '../composables/use-i18n'

/**
 * Ein Betrag: `known` mit Preis für alle Tokens, `partial` mit Tokens ohne Preis (der Betrag
 * nennt nur die bekannten), `unknown` ganz ohne Preis.
 */
export type CostAmount = { kind: 'known'; usd: number } | { kind: 'partial'; usd: number } | { kind: 'unknown' }

/** Worauf ein Betrag beruht: Schätzung aus der Preistabelle oder Angabe von Claude Code. */
export type AmountBasis = 'estimated' | 'reported'

type DayStyle = 'short' | 'long' | 'weekday'

interface Formats {
  usd: Intl.NumberFormat
  tokens: Intl.NumberFormat
  count: Intl.NumberFormat
  percent: Intl.NumberFormat
  days: Record<DayStyle, Intl.DateTimeFormat>
}

const formatsByLocale = new Map<string, Formats>()

function formats(): Formats {
  const locale = currentLocale()
  let found = formatsByLocale.get(locale)
  if (!found) {
    const day = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
    found = {
      usd: new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }),
      tokens: new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }),
      count: new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
      percent: new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }),
      days: {
        short: day({ day: 'numeric', month: 'short' }),
        long: day({ day: 'numeric', month: 'long', year: 'numeric' }),
        weekday: day({ weekday: 'short', day: 'numeric', month: 'short' })
      }
    }
    formatsByLocale.set(locale, found)
  }
  return found
}

const CENT = 0.01

/** Ein bekannter Betrag; einer unter einem halben Cent heißt `< 0,01 $`, nicht 0,00 $. */
export function formatUsd(usd: number): string {
  const { usd: format } = formats()
  if (usd > 0 && usd < CENT / 2) return m().costs.amount.belowCent(format.format(CENT))
  return format.format(usd)
}

/** Die Art des Betrags aus der Summe mit Preis und den Tokens ohne Preis. */
export function amountOf(usd: number, tokensWithoutPrice: number, tokens: number): CostAmount {
  if (tokensWithoutPrice <= 0) return { kind: 'known', usd }
  return tokensWithoutPrice >= tokens ? { kind: 'unknown' } : { kind: 'partial', usd }
}

/** Betrag und Wort für das Unbekannte getrennt, damit die Ansicht das Wort leiser setzen kann. */
export function amountParts(amount: CostAmount): { money?: string; unknown?: string } {
  const words = m().costs.amount
  if (amount.kind === 'unknown') return { unknown: words.unknown }
  const money = formatUsd(amount.usd)
  return amount.kind === 'partial' ? { money, unknown: words.plusUnknown } : { money }
}

/** Der Betrag als ein Text, etwa für den Namen eines Balkens. */
export function formatAmount(amount: CostAmount): string {
  const { money, unknown } = amountParts(amount)
  return [money, unknown].filter(Boolean).join(' ')
}

export function basisLabel(basis: AmountBasis): string {
  return m().costs.amount[basis]
}

/** Der Betrag mit seiner Grundlage hinter der Zahl, für Namen, die man hört: „8,00 $ geschätzt + unbekannt“. */
export function amountWithBasis(amount: CostAmount, basis: AmountBasis): string {
  const { money, unknown } = amountParts(amount)
  return [money, money && basisLabel(basis), unknown].filter(Boolean).join(' ')
}

/** Tokens kurz: „1,2 Mio.“, „1.2M“. */
export function formatTokens(count: number): string {
  return formats().tokens.format(count)
}

export function formatCount(count: number): string {
  return formats().count.format(count)
}

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE

/** Eine Dauer in h, min und s; ohne Wert „–“, aus Zeitstempeln gekennzeichnet. */
export function formatDuration(ms: number | undefined, { fromTimestamps = false } = {}): string {
  const words = m().costs
  if (ms === undefined) return words.amount.missing
  const text = durationText(ms)
  return fromTimestamps ? words.duration.fromTimestamps(text) : text
}

function durationText(ms: number): string {
  const words = m().costs.duration
  if (ms <= 0) return words.seconds(0)
  if (ms < SECOND) return words.belowSecond
  if (ms < MINUTE) return words.seconds(Math.floor(ms / SECOND))
  if (ms < HOUR) return words.minutes(Math.floor(ms / MINUTE))
  return words.hours(Math.floor(ms / HOUR), Math.floor((ms % HOUR) / MINUTE))
}

/** Der Anteil zwischen 0 und 1; ohne Ganzes 0. */
export function shareRatio(part: number, whole: number): number {
  if (!(whole > 0) || !(part > 0)) return 0
  return Math.min(1, part / whole)
}

/** Ein Anteil in Prozent; ein Anteil unter einem halben Prozent heißt `< 1 %`, nicht 0 %. */
export function formatShare(ratio: number): string {
  if (ratio > 0 && ratio < 0.005) return m().costs.share.belowOne
  return formats().percent.format(ratio)
}

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

/** Ein Kalendertag `JJJJ-MM-TT`; ein anderer Text (etwa `unknown`) bleibt, wie er ist. */
export function formatDay(day: string, style: DayStyle): string {
  const parts = DAY_PATTERN.exec(day)
  if (!parts) return day
  return formats().days[style].format(Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])))
}
