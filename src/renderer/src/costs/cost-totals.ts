/**
 * Die Summe einer Menge von Sessions im gewählten Zeitraum (kosten/06, 07): die
 * Summe aus `sumSessions` (Tokens, gemeldete Kosten, Dauern, Kennzahlen aus 12),
 * dazu Geld und Tokens aus `money.ts` und die Sessions, die gezählt haben. Jede
 * Session zählt einmal. Eine Session ohne Tokens im Zeitraum fällt weg, wie in
 * `sumSessions`; gemeldete Kosten, Dauern und Kennzahlen zählen dann ganz, denn
 * es gibt sie nicht je Tag.
 */
import type { SessionId } from '../../../shared/brands'
import type { UsageBucket } from '../../../shared/claude-data/usage-sums'
import { costUsageOf, type CostData, type CostUsage } from '../../../shared/costs/cost-data'
import { sumSessions, type CostSum } from '../../../shared/costs/cost-sum'
import type { PriceTable } from '../../../shared/costs/estimate'
import { addMoney, bucketMoney, moneyAmount, noMoney, priceTableOf, type CostMoney } from './money'
import type { CostAmount } from './format'
import { lastDays } from './day-history'
import type { CostRange } from './range'

/** Was jede Summe einer Seite braucht: der Stoff, die Sessions nach ID, die Preise und der Zeitraum. */
export interface CostContext {
  data: CostData
  usage: ReadonlyMap<string, CostUsage>
  table: PriceTable
  range: CostRange
  /** Nur diese Tage; ohne alle. */
  days?: (day: string) => boolean
}

export interface CostTotal {
  sum: CostSum
  money: CostMoney
  amount: CostAmount
  /** Die Sessions, die gezählt haben, jede einmal. */
  ids: SessionId[]
  /** Nur Tage des Zeitraums zählen (7 oder 30 Tage); gemeldete Beträge, Dauern und Kennzahlen zählen trotzdem ganz. */
  ranged: boolean
}

/** Die Tage des Zeitraums als Prüfung; „Alles“ prüft nichts. */
export function rangeDays(range: CostRange, today: string): ((day: string) => boolean) | undefined {
  if (range === 'all') return undefined
  const days = new Set(lastDays(today, range))
  return (day) => days.has(day)
}

export function costContext(data: CostData, range: CostRange): CostContext {
  const days = rangeDays(range, data.today)
  const context: CostContext = { data, usage: costUsageOf(data), table: priceTableOf(data), range }
  if (days) context.days = days
  return context
}

/** Die Summen `buckets`, die im Zeitraum liegen. */
export function inRange(context: CostContext, buckets: readonly UsageBucket[]): UsageBucket[] {
  const { days } = context
  return days ? buckets.filter((bucket) => days(bucket.day)) : [...buckets]
}

/** Die Summen der Session im Zeitraum. */
export const bucketsInRange = (context: CostContext, session: CostUsage): UsageBucket[] =>
  inRange(context, Object.values(session.buckets))

/** Geld und Tokens einer Session im Zeitraum. */
function sessionMoney(context: CostContext, session: CostUsage): CostMoney {
  const money = noMoney()
  for (const bucket of bucketsInRange(context, session))
    addMoney(money, bucketMoney(context.table, bucket, session.route.provider))
  return money
}

/** Geld und Tokens der Sessions `ids` im Zeitraum je Schlüssel einer Summe (Tag, Modell, Effort), mit dem Provider ihrer Session. */
export function moneyByBucket(
  context: CostContext,
  ids: readonly SessionId[],
  pick: (bucket: UsageBucket) => string
): Map<string, CostMoney> {
  const groups = new Map<string, CostMoney>()
  for (const id of ids) {
    const session = context.usage.get(id)
    if (!session) continue
    for (const bucket of bucketsInRange(context, session)) {
      const key = pick(bucket)
      const money = groups.get(key) ?? noMoney()
      addMoney(money, bucketMoney(context.table, bucket, session.route.provider))
      groups.set(key, money)
    }
  }
  return groups
}

/** Die Summe der Sessions `ids` im Zeitraum. */
export function totalOf(context: CostContext, ids: Iterable<SessionId>): CostTotal {
  const unique = [...new Set(ids)]
  const sum = sumSessions(unique, context.usage, context.days ? { days: context.days } : {})
  const money = noMoney()
  const counted: SessionId[] = []
  for (const id of unique) {
    const session = context.usage.get(id)
    if (!session) continue
    const buckets = bucketsInRange(context, session)
    if (context.days && !buckets.length) continue
    counted.push(id)
    addMoney(money, sessionMoney(context, session))
  }
  return { sum, money, amount: moneyAmount(money), ids: counted, ranged: context.days !== undefined }
}

/** Ein Kalendertag `JJJJ-MM-TT`; andere Schlüssel (etwa ein leerer Tag) zählen in keinem Verlauf. */
export const isCalendarDay = (day: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(day)

/** Der erste und der letzte Kalendertag mit Tokens über alle Sessions; ohne Tokens fehlen beide. */
export function activeDays(data: Pick<CostData, 'sessions'>): { first?: string; last?: string } {
  const days: { first?: string; last?: string } = {}
  for (const session of data.sessions)
    for (const { day } of [...session.own, ...session.subagents]) {
      if (!isCalendarDay(day)) continue
      if (days.first === undefined || day < days.first) days.first = day
      if (days.last === undefined || day > days.last) days.last = day
    }
  return days
}

/** Der letzte Tag mit Tokens der Sessions `ids`, für einen leeren Zeitraum einer Kostenseite (kosten/07). */
export function lastActiveDayOf(data: Pick<CostData, 'sessions'>, ids: readonly SessionId[]): string | undefined {
  const wanted = new Set<string>(ids)
  return activeDays({ sessions: data.sessions.filter(({ sessionId }) => wanted.has(sessionId)) }).last
}
