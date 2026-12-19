/**
 * Das Modell der Kostenseite einer Session (kosten/07): wo sie zählt (Tickets,
 * Features, Epics), ihre Summe im Zeitraum, die Tabellen nach Provider, Modell
 * (Subagenten getrennt, das angefragte Modell, wenn es abweicht), Effort und Art
 * der Tokens, der Verlauf über ihre Tage und die Sessions, die sie gestartet hat,
 * mit eigener Summe. Die Kennzahlen aus kosten/12 stehen in `figures.ts`.
 */
import type { SessionId } from '../../../shared/brands'
import type { TokenCounts, UsageBucket } from '../../../shared/claude-data/usage-sums'
import type { CostUsage } from '../../../shared/costs/cost-data'
import { modelKey } from '../../../shared/costs/estimate'
import type { SessionStatus } from '../../../shared/session'
import { m } from '../composables/use-i18n'
import { formatTime } from '../util/format'
import { breakdownsOf, type BreakdownRow, type ShareRow } from './breakdowns'
import { totalOf, type CostContext, type CostTotal } from './cost-totals'
import type { CostDay } from './day-history'
import { amountFigure, type CostFigure } from './figures'
import { formatDuration, formatTokens } from './format'
import { addMoney, bucketMoney, byMoney, moneyShare, noMoney, type CostMoney } from './money'
import { dayTotals, historyDays } from './overview'
import { epicName, featureName, sessionName, ticketName } from './scope'
import { sessionLines, sessionNotes, type SessionLine, type SessionNote } from './session-lines'

interface PlaceLink {
  id: string
  title: string
}

interface ModelRow {
  key: string
  model: string
  /** Das angefragte Modell, wenn es vom genutzten abweicht. */
  requestedModel?: string
  /** Die Summe der Subagenten, nicht der Session selbst. */
  subagents: boolean
  money: CostMoney
  share: number
}

type TokenKind = 'input' | 'output' | 'cacheWrite5m' | 'cacheWrite1h' | 'cacheRead'

interface TokenKindRow {
  kind: TokenKind
  money: CostMoney
  share: number
}

type SessionTableKind = 'model' | 'tokenKind' | 'provider' | 'effort'

export interface SessionTable {
  kind: SessionTableKind
  rows: ShareRow[]
}

export interface SessionPage {
  id: SessionId
  title: string
  status?: SessionStatus
  total: CostTotal
  sessions: readonly SessionId[]
  tickets: PlaceLink[]
  features: PlaceLink[]
  epics: PlaceLink[]
  notes: SessionNote[]
  providers: BreakdownRow[]
  models: ModelRow[]
  efforts: BreakdownRow[]
  tokenKinds: TokenKindRow[]
  /** Die vier Tabellen in ihrer Folge: Modell, Art der Tokens, Provider, Effort. */
  tables: SessionTable[]
  days: CostDay[]
  started: SessionLine[]
  /** Die Summe der gestarteten Sessions, oben nicht enthalten; fehlt ohne sie. */
  startedTotal?: CostTotal
}

const TOKEN_KINDS: readonly TokenKind[] = ['input', 'output', 'cacheWrite5m', 'cacheWrite1h', 'cacheRead']

const inRange = (context: CostContext, buckets: readonly UsageBucket[]): UsageBucket[] => {
  const { days } = context
  return days ? buckets.filter((bucket) => days(bucket.day)) : [...buckets]
}

function modelRows(context: CostContext, session: CostUsage, whole: CostMoney): ModelRow[] {
  const rows = new Map<string, ModelRow>()
  const add = (bucket: UsageBucket, subagents: boolean) => {
    const model = modelKey(bucket.model)
    const requested = bucket.requestedModel && modelKey(bucket.requestedModel)
    const key = [model, requested ?? '', subagents ? 'sub' : ''].join('|')
    const row = rows.get(key) ?? { key, model, subagents, money: noMoney(), share: 0 }
    if (requested && requested !== model) row.requestedModel = requested
    addMoney(row.money, bucketMoney(context.table, bucket, session.route.provider))
    rows.set(key, row)
  }
  for (const bucket of inRange(context, session.own)) add(bucket, false)
  for (const bucket of inRange(context, session.subagents)) add(bucket, true)
  return [...rows.values()]
    .map((row) => ({ ...row, share: moneyShare(row.money, whole) }))
    .sort((a, b) => Number(a.subagents) - Number(b.subagents) || byMoney(a.money, b.money))
}

/** Eine Summe mit nur einer Art der Tokens, damit der Preis je Art gilt. */
function onlyKind(bucket: UsageBucket, kind: TokenKind): UsageBucket {
  const tokens: TokenCounts = {
    input: 0,
    output: 0,
    cacheWrite5m: 0,
    cacheWrite1h: 0,
    cacheRead: 0,
    webSearch: 0,
    webFetch: 0,
    answers: 0
  }
  tokens[kind] = bucket.tokens[kind]
  return { ...bucket, tokens }
}

function tokenKindRows(context: CostContext, session: CostUsage, whole: CostMoney): TokenKindRow[] {
  const buckets = inRange(context, [...session.own, ...session.subagents])
  return TOKEN_KINDS.map((kind) => {
    const money = noMoney()
    for (const bucket of buckets)
      if (bucket.tokens[kind])
        addMoney(money, bucketMoney(context.table, onlyKind(bucket, kind), session.route.provider))
    return { kind, money, share: moneyShare(money, whole) }
  })
}

/** Die Tage der Session im Zeitraum, vom ersten bis zum letzten mit Tokens. */
function sessionDays(context: CostContext, session: CostUsage, id: SessionId): CostDay[] {
  const days = inRange(context, [...session.own, ...session.subagents])
    .map(({ day }) => day)
    .filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day))
    .sort()
  const [first] = days
  const last = days.at(-1)
  return first && last ? dayTotals(context, [id], historyDays('all', last, first)) : []
}

function placeLinks(context: CostContext, id: SessionId) {
  const { data } = context
  const place = data.assignment.sessions[id]
  return {
    tickets: (place?.tickets ?? []).map((path) => ({ id: path, title: ticketName(data, path) })),
    features: (place?.features ?? []).map((feature) => ({ id: feature, title: featureName(data, feature) })),
    epics: (place?.epics ?? []).map((epic) => ({ id: epic, title: epicName(data, epic) }))
  }
}

/** Die Seite der Session `key`; ohne Verbrauch im Stoff `undefined`. */
export function sessionPage(context: CostContext, key: string): SessionPage | undefined {
  const session = context.usage.get(key)
  if (!session) return undefined
  const id = session.sessionId
  const total = totalOf(context, [id])
  const breakdowns = breakdownsOf(context, total)
  const rowsOf = (kind: 'provider' | 'effort') => breakdowns.find((one) => one.kind === kind)?.rows ?? []
  const startedIds = context.data.assignment.sessions[id]?.started ?? []
  const startedTotal = totalOf(context, startedIds)
  const providers = rowsOf('provider')
  const models = modelRows(context, session, total.money)
  const efforts = rowsOf('effort')
  const tokenKinds = tokenKindRows(context, session, total.money)
  const page: SessionPage = {
    id,
    title: sessionName(context.data, id),
    total,
    sessions: [id],
    ...placeLinks(context, id),
    notes: sessionNotes(context, id).filter(({ key }) => key !== 'reported'),
    providers,
    models,
    efforts,
    tokenKinds,
    tables: [
      { kind: 'model', rows: models.map(modelShareRow) },
      {
        kind: 'tokenKind',
        rows: tokenKinds.map(({ kind, money, share }) => ({
          key: kind,
          label: m().costs.tokenKinds[kind],
          money,
          share
        }))
      },
      { kind: 'provider', rows: providers },
      { kind: 'effort', rows: efforts }
    ],
    days: sessionDays(context, session, id),
    started: sessionLines(context, startedIds, startedTotal)
  }
  const status = context.data.names.sessions[id]?.status
  if (status) page.status = status
  if (page.started.length) page.startedTotal = startedTotal
  return page
}

/** Ein Modell als Zeile: Subagenten und angefragtes Modell als Hinweis; ganz ohne Preis „Preis eintragen“. */
function modelShareRow(row: ModelRow): ShareRow {
  const words = m().costs
  const notes = [
    ...(row.subagents ? [words.groups.subagents] : []),
    ...(row.requestedModel ? [`${words.columns.requestedModel}: ${row.requestedModel}`] : [])
  ]
  const shown: ShareRow = { key: row.key, label: row.model, money: row.money, share: row.share, notes, mono: true }
  if (row.money.tokensWithoutPrice >= row.money.tokens && row.money.tokens > 0) shown.priceModel = row.model
  return shown
}

/** Ein Zeitpunkt in lokaler Zeit, wie anderswo in der App. */
const timeFigure = (iso: string | undefined, label: string): CostFigure => ({
  value: iso && !Number.isNaN(Date.parse(iso)) ? formatTime(Date.parse(iso)) : m().costs.amount.missing,
  label
})

/** Die Summenzeile der Session: geschätzt und gemeldet, Tokens, Beginn und Ende, Laufzeit und Modellzeit. */
export function sessionFigures(page: SessionPage): CostFigure[] {
  const words = m().costs
  const { sum, money, amount } = page.total
  const reported = sum.reported.kinds.missing ? undefined : sum.reported.costUSD
  const reportedFigure: CostFigure =
    reported === undefined
      ? { value: words.amount.missing, label: words.amount.reported }
      : amountFigure({ kind: 'known', usd: reported }, 'reported')
  if (sum.reported.kinds['includes-origin']) reportedFigure.note = words.notes.includesOrigin
  return [
    amountFigure(amount, 'estimated'),
    reportedFigure,
    { value: formatTokens(money.tokens), label: words.figures.tokens },
    { value: formatTokens(money.input), label: words.figures.input },
    { value: formatTokens(money.output), label: words.figures.output },
    timeFigure(sum.startedAt, words.columns.start),
    timeFigure(sum.endedAt, words.columns.end),
    {
      value: formatDuration(sum.runtime.missing ? undefined : sum.runtime.ms, {
        fromTimestamps: sum.runtime.fromTimestamps > 0
      }),
      label: words.figures.runtime
    },
    { value: formatDuration(sum.modelTime.missing ? undefined : sum.modelTime.ms), label: words.figures.modelTime }
  ]
}
