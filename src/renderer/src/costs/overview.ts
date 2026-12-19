/**
 * Das Modell der Übersicht „Kosten“ (kosten/06, Variante A des Klick-Dummys):
 * die Summe des Ordners, der Verlauf je Tag, die Features als Zeilen (nach
 * Betrag), gruppiert nach Epic mit „Ohne Epic“, „Ohne Ticket“ abgesetzt und
 * die fünf teuersten Sessions. Jede Session zählt in einer Summe einmal; eine
 * Zeile ohne Session im Zeitraum fällt weg. Die Aufschlüsselungen stehen in
 * `breakdowns.ts`, die Werte der Summenzeile in `summary.ts`.
 */
import type { SessionId } from '../../../shared/brands'
import type { SessionStatus } from '../../../shared/session'
import { m } from '../composables/use-i18n'
import { activeDays, costContext, moneyByBucket, totalOf, type CostContext, type CostTotal } from './cost-totals'
import { fillDays, lastDays, type CostDay } from './day-history'
import { byMoney, moneyAmount, moneyShare } from './money'
import type { CostRange } from './range'
import { sessionName } from './scope'

/** Eine Zeile mit ihrer Summe und ihrem Anteil am Ordner (0 bis 1). */
export interface CostRow {
  id: string
  title: string
  total: CostTotal
  share: number
}

export interface FeatureRow extends CostRow {
  /** Der Ordner des Features wie in der Feature-Liste: `.scratch/kosten/`. */
  path: string
  /** Tickets mit Sessions im Zeitraum. */
  tickets: number
}

/** Ein Epic mit seinen Features; `id` fehlt bei „Ohne Epic“. */
export interface EpicGroup extends Omit<CostRow, 'id'> {
  id?: string
  features: FeatureRow[]
}

export interface SessionRow extends CostRow {
  id: SessionId
  status?: SessionStatus
  /** Wo die Session zählt: Tickets und Feature, sonst Feature, Epic oder „Ohne Ticket“. */
  place: string
}

interface CostsOverview {
  context: CostContext
  total: CostTotal
  /** Im Zeitraum gibt es keine Tokens. */
  empty: boolean
  /** Der letzte Tag mit Tokens überhaupt, für den leeren Zeitraum. */
  lastActiveDay?: string
  days: CostDay[]
  features: FeatureRow[]
  epics: EpicGroup[]
  withoutTicket?: CostRow
  topSessions: SessionRow[]
}

const TOP_SESSIONS = 5
/** Höchstens so viele Tage zeigt der Verlauf über „Alles“. */
const MAX_HISTORY_DAYS = 366
const DAY_MS = 86_400_000

const byTotal = (a: CostRow, b: CostRow): number =>
  byMoney(a.total.money, b.total.money) || a.title.localeCompare(b.title)

/** Die Tage des Verlaufs: 7 oder 30 bis heute, „Alles“ vom ersten Tag mit Tokens an. */
export function historyDays(range: CostRange, today: string, firstDay: string | undefined): string[] {
  if (range !== 'all') return lastDays(today, range)
  const span = firstDay ? Math.round((Date.parse(today) - Date.parse(firstDay)) / DAY_MS) + 1 : 1
  return lastDays(today, Math.min(MAX_HISTORY_DAYS, Math.max(1, Number.isFinite(span) ? span : 1)))
}

/** Geld und Tokens je Tag über die Sessions `ids`, für den Verlauf. */
export function dayTotals(context: CostContext, ids: readonly SessionId[], days: readonly string[]): CostDay[] {
  const known = [...moneyByBucket(context, ids, (bucket) => bucket.day)].map(([day, money]) => ({
    day,
    amount: moneyAmount(money),
    tokens: money.tokens,
    tokensWithoutPrice: money.tokensWithoutPrice
  }))
  return fillDays(days, known)
}

/** Eine Zeile mit ihrer Summe; der Anteil misst sich an `whole`. */
function rowOf(context: CostContext, whole: CostTotal, id: string, title: string, ids: readonly SessionId[]) {
  const total = totalOf(context, ids)
  return { id, title, total, share: moneyShare(total.money, whole.money) }
}

/** Die Features `ids` mit Sessions im Zeitraum als Zeilen, die teuerste zuerst; der Anteil misst sich an `whole`. */
export function featureRows(context: CostContext, whole: CostTotal, ids: readonly string[]): FeatureRow[] {
  const { assignment, names, root } = context.data
  const rows: FeatureRow[] = []
  for (const id of ids) {
    const node = assignment.features[id]
    if (!node) continue
    const row = rowOf(context, whole, id, names.features[id]?.title ?? id, node.sessions)
    if (!row.total.sum.sessions) continue
    const counted = new Set(row.total.ids)
    const tickets = node.tickets.filter((path) =>
      assignment.tickets[path]?.sessions.some((session) => counted.has(session))
    ).length
    rows.push({ ...row, path: `${root}/${id}/`, tickets })
  }
  return rows.sort(byTotal)
}

function epicGroups(context: CostContext, folder: CostTotal): EpicGroup[] {
  const { assignment, names } = context.data
  const groups: EpicGroup[] = []
  for (const node of Object.values(assignment.epics)) {
    const row = rowOf(context, folder, node.id, names.epics[node.id]?.title ?? node.id, node.sessions)
    if (row.total.sum.sessions) groups.push({ ...row, features: featureRows(context, folder, node.features) })
  }
  groups.sort((a, b) => byMoney(a.total.money, b.total.money) || a.title.localeCompare(b.title))
  const { features, sessions } = assignment.withoutEpic
  const without = rowOf(context, folder, '', m().costs.groups.noEpic, sessions)
  if (without.total.sum.sessions) {
    const { id: _none, ...rest } = without
    groups.push({ ...rest, features: featureRows(context, folder, features) })
  }
  return groups
}

/** Wo eine Session zählt, als kurzer Text: „#06, #07 · Kosten“, sonst Feature, Epic oder „Ohne Ticket“. */
function placeOf(context: CostContext, id: SessionId): string {
  const { assignment, names } = context.data
  const place = assignment.sessions[id]
  const feature = (key: string | undefined) => (key === undefined ? undefined : (names.features[key]?.title ?? key))
  if (place?.tickets.length) {
    const numbers = place.tickets.map((path) => `#${names.tickets[path]?.number ?? path}`).join(', ')
    const first = feature(assignment.tickets[place.tickets[0] ?? '']?.feature)
    return first ? `${numbers} · ${first}` : numbers
  }
  const direct = feature(place?.features[0])
  if (direct) return direct
  const epic = place?.epics[0]
  return epic ? (names.epics[epic]?.title ?? epic) : m().costs.groups.noTicket
}

/** Hat die Session im Zeitraum Verbrauch: Tokens oder einen gemeldeten Betrag? */
const used = ({ total }: SessionRow): boolean => total.money.tokens > 0 || total.sum.reported.costUSD > 0

/** Die fünf teuersten Sessions im Zeitraum; eine Session ganz ohne Verbrauch gehört nicht dazu (kosten/06). */
function topSessions(context: CostContext, folder: CostTotal): SessionRow[] {
  const { names } = context.data
  return folder.ids
    .map((id) => {
      const facts = names.sessions[id]
      const row: SessionRow = {
        ...rowOf(context, folder, id, sessionName(context.data, id), [id]),
        id,
        place: placeOf(context, id)
      }
      if (facts?.status) row.status = facts.status
      return row
    })
    .filter(used)
    .sort(byTotal)
    .slice(0, TOP_SESSIONS)
}

/** Die Übersicht des Ordners im Zeitraum. */
export function costsOverview(data: CostContext['data'], range: CostRange): CostsOverview {
  const context = costContext(data, range)
  const total = totalOf(context, data.assignment.folder)
  const active = activeDays(data)
  const overview: CostsOverview = {
    context,
    total,
    empty: total.money.tokens <= 0,
    days: dayTotals(context, total.ids, historyDays(range, data.today, active.first)),
    features: featureRows(context, total, Object.keys(data.assignment.features)),
    epics: epicGroups(context, total),
    topSessions: topSessions(context, total)
  }
  if (active.last) overview.lastActiveDay = active.last
  const without = rowOf(context, total, 'without-ticket', m().costs.groups.noTicket, data.assignment.withoutTicket)
  if (without.total.sum.sessions) overview.withoutTicket = without
  return overview
}
