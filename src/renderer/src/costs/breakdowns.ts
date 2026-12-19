/**
 * Die Aufschlüsselungen einer Summe (kosten/06, 07): nach Ticket-Typ und Provider
 * je Session (eine Session an Tickets verschiedener Typen zählt bei jedem Typ
 * einmal, kosten/04), nach Modell und Effort je Summe des Transkripts. Jede Zeile
 * mit Betrag, Tokens und Anteil am Ganzen, der größte Betrag zuerst.
 */
import type { SessionId } from '../../../shared/brands'
import { UNKNOWN } from '../../../shared/claude-data/usage-sums'
import { modelKey } from '../../../shared/costs/estimate'
import { m } from '../composables/use-i18n'
import { moneyByBucket, totalOf, type CostContext, type CostTotal } from './cost-totals'
import { addMoney, byMoney, moneyShare, noMoney, type CostMoney } from './money'

type BreakdownKind = 'ticketType' | 'provider' | 'model' | 'effort'

export interface BreakdownRow {
  key: string
  label: string
  money: CostMoney
  share: number
}

/** Eine Zeile einer Tabelle mit Anteil (`CostShareTable.vue`); `priceModel`: ohne Preis „Preis eintragen“ für dieses Modell. */
export interface ShareRow extends BreakdownRow {
  notes?: string[]
  priceModel?: string
  /** Der Name ist eine Kennung (Modell), in Festbreitenschrift. */
  mono?: boolean
}

export interface Breakdown {
  kind: BreakdownKind
  rows: BreakdownRow[]
}

const unknownWord = (value: string): string | undefined =>
  value === UNKNOWN || !value ? m().costs.page.unknown : undefined

const LABELS: Record<BreakdownKind, (key: string) => string> = {
  ticketType: (type) => m().workflow.types[type] ?? type,
  provider: (provider) => unknownWord(provider) ?? m().costs.page.providers[provider] ?? provider,
  model: (model) => unknownWord(model) ?? model,
  effort: (effort) => unknownWord(effort) ?? m().costs.page.efforts[effort] ?? effort
}

function rowsOf(kind: BreakdownKind, groups: Map<string, CostMoney>, whole: CostMoney): BreakdownRow[] {
  return [...groups]
    .filter(([, money]) => money.tokens > 0 || money.usd > 0)
    .map(([key, money]) => ({ key, label: LABELS[kind](key), money, share: moneyShare(money, whole) }))
    .sort((a, b) => byMoney(a.money, b.money) || a.label.localeCompare(b.label))
}

/** Je Schlüssel die Summe seiner Sessions, jede Session einmal je Schlüssel. */
function bySessions(context: CostContext, lists: Iterable<[string, readonly SessionId[]]>): Map<string, CostMoney> {
  const groups = new Map<string, CostMoney>()
  for (const [key, ids] of lists) groups.set(key, totalOf(context, ids).money)
  return groups
}

function providerLists(context: CostContext, ids: readonly SessionId[]): Map<string, SessionId[]> {
  const lists = new Map<string, SessionId[]>()
  for (const id of ids) {
    const provider = context.usage.get(id)?.route.provider ?? UNKNOWN
    lists.set(provider, [...(lists.get(provider) ?? []), id])
  }
  return lists
}

/** Die vier Aufschlüsselungen einer Summe; Ticket-Typen nur aus den Sessions dieser Summe. */
export function breakdownsOf(context: CostContext, total: CostTotal): Breakdown[] {
  const counted = new Set(total.ids)
  const types = Object.entries(context.data.assignment.types).map(([type, ids]): [string, SessionId[]] => [
    type,
    ids.filter((id) => counted.has(id))
  ])
  const whole = total.money
  return [
    { kind: 'ticketType', rows: rowsOf('ticketType', bySessions(context, types), whole) },
    { kind: 'provider', rows: rowsOf('provider', bySessions(context, providerLists(context, total.ids)), whole) },
    {
      kind: 'model',
      rows: rowsOf(
        'model',
        moneyByBucket(context, total.ids, (bucket) => modelKey(bucket.model)),
        whole
      )
    },
    {
      kind: 'effort',
      rows: rowsOf(
        'effort',
        moneyByBucket(context, total.ids, (bucket) => bucket.effort),
        whole
      )
    }
  ]
}

/** Neben dem Ganzen: Gesamtsumme der Zeilen. Mehr als das Ganze heißt, Sessions zählen bei mehreren Typen. */
export function overlaps(breakdown: Breakdown, whole: CostMoney): boolean {
  const money = noMoney()
  for (const row of breakdown.rows) addMoney(money, row.money)
  return money.tokens > whole.tokens
}
