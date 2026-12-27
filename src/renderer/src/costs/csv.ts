/**
 * „CSV exportieren“ (kosten/06): eine Zeile je Session, Provider, Modell, Effort
 * und Tag (eine Summe des Transkripts, `UsageBucket`), nur Tage des Zeitraums.
 * Die Spaltennamen sind feste Schlüssel, keine Wörter der Oberfläche, damit eine
 * Auswertung sie in jeder Sprache findet.
 *
 * Zeilen, die man addieren kann, sind Tokens und geschätzter Betrag. Der
 * gemeldete Betrag gibt es nur je Session und Modell: Er steht in der ersten
 * Zeile dieses Paars, die übrigen bleiben leer, damit die Spalte addiert den
 * gemeldeten Betrag ergibt. Ein gemeldetes Modell ohne Antworten im Transkript
 * (Hintergrundaufrufe, meist Haiku) bekommt eine eigene Zeile ohne Tag und
 * Tokens. `reported_origin` sagt bei einer Abzweigung, ob ihr gemeldeter Betrag
 * den Ursprung enthält (`included`) oder ohne ihn ist (`subtracted`). Was die Session beschreibt (Beginn, Ende, Dauern,
 * Zuordnung, Kennzahlen aus kosten/12), steht in jeder ihrer Zeilen. Ohne Preis
 * bleibt der geschätzte Betrag leer, nie 0. Zeiten als ISO 8601 mit der Zone des
 * Ordners, Dauern in Sekunden. Keine Pfade: Tickets heißen nach Nummer und Titel.
 */
import type { SessionId } from '../../../shared/brands'
import type { UsageBucket } from '../../../shared/claude-data/usage-sums'
import type { CostUsage } from '../../../shared/costs/cost-data'
import { countsTotal as total } from '../../../shared/claude-data/usage-metrics'
import { estimateBucket, modelKey } from '../../../shared/costs/estimate'
import { m } from '../composables/use-i18n'
import { bucketsInRange, type CostContext } from './cost-totals'
import { changedFileCount } from './figures'

export const CSV_COLUMNS = [
  'session_id',
  'provider',
  'model',
  'requested_model',
  'effort',
  'day',
  'started_at',
  'ended_at',
  'runtime_s',
  'model_time_s',
  'input_tokens',
  'output_tokens',
  'cache_write_tokens',
  'cache_read_tokens',
  'reported_usd',
  'estimated_usd',
  'ticket',
  'ticket_type',
  'feature',
  'epic',
  'tool_calls',
  'failed_tool_calls',
  'subagents',
  'changed_files',
  'outside_files',
  'lines_added',
  'lines_removed',
  'prompts',
  'turns',
  'compactions',
  // Neue Spalten nur hinten anhängen: Auswertungen finden die alten an ihrer Stelle.
  'reported_origin'
] as const

type Column = (typeof CSV_COLUMNS)[number]
type Cell = string | number | undefined
type Row = Record<Column, Cell>
/** Die Spalten, die je Summe wechseln; die übrigen beschreiben die Session. */
type BucketColumn =
  | 'model'
  | 'requested_model'
  | 'effort'
  | 'day'
  | 'input_tokens'
  | 'output_tokens'
  | 'cache_write_tokens'
  | 'cache_read_tokens'
  | 'reported_usd'
  | 'estimated_usd'
type SessionCells = Record<Exclude<Column, BucketColumn>, Cell>

/** Ein Wert in Anführungszeichen, wenn er Trenner, Anführungszeichen oder Umbrüche enthält. */
function cell(value: Cell): string {
  if (value === undefined) return ''
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
  // Ein Text, den eine Tabelle als Formel läse, bekommt ein Hochkomma davor.
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const seconds = (ms: number | undefined): number | undefined => (ms === undefined ? undefined : Math.round(ms / 1000))
const usd = (value: number): number => Math.round(value * 1_000_000) / 1_000_000

/** Ein Zeitpunkt als ISO 8601 in `timeZone` mit Versatz, etwa `2026-12-08T09:10:00+01:00`. */
export function isoInZone(timestamp: string | undefined, timeZone: string): string | undefined {
  const time = timestamp === undefined ? Number.NaN : Date.parse(timestamp)
  if (Number.isNaN(time)) return undefined
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'longOffset'
    }).formatToParts(time)
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((one) => one.type === type)?.value ?? ''
    const offset = part('timeZoneName').replace('GMT', '') || '+00:00'
    return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}:${part('second')}${offset}`
  } catch {
    return new Date(time).toISOString()
  }
}

/** Was die Session beschreibt: Zuordnung ohne Pfade und Kennzahlen. */
function sessionCells(context: CostContext, session: CostUsage): SessionCells {
  const { assignment, names, timeZone } = context.data
  const place = assignment.sessions[session.sessionId]
  const join = (values: readonly string[]) => [...new Set(values)].join('; ') || undefined
  const tickets = place?.tickets ?? []
  const { metrics } = session
  const lines = metrics.reported.kind === 'missing' ? {} : metrics.reported.metrics
  return {
    session_id: session.sessionId,
    provider: session.route.provider,
    started_at: isoInZone(session.startedAt, timeZone),
    ended_at: isoInZone(session.endedAt, timeZone),
    runtime_s: seconds(session.runtime?.ms),
    model_time_s: seconds(session.modelTime),
    ticket: join(tickets.map((path) => `#${names.tickets[path]?.number ?? ''} ${names.tickets[path]?.title ?? ''}`)),
    ticket_type: join(tickets.map((path) => assignment.tickets[path]?.type ?? '')),
    feature: join((place?.features ?? []).map((id) => names.features[id]?.title ?? id)),
    epic: join((place?.epics ?? []).map((id) => names.epics[id]?.title ?? id)),
    tool_calls: total(metrics.tools),
    failed_tool_calls: total(metrics.failedTools),
    subagents: metrics.subagents,
    changed_files: changedFileCount(metrics),
    outside_files: metrics.outsideFiles,
    lines_added: lines.linesAdded,
    lines_removed: lines.linesRemoved,
    prompts: metrics.prompts,
    turns: metrics.turns,
    compactions: total(metrics.compactions),
    reported_origin: ORIGIN_CELL[session.reported.kind]
  }
}

const ORIGIN_CELL: Record<CostUsage['reported']['kind'], Cell> = {
  missing: undefined,
  own: undefined,
  'without-origin': 'subtracted',
  'includes-origin': 'included'
}

/** Der gemeldete Betrag eines Modells der Session; `cost-state` nennt das Modell mit oder ohne Datum. */
function reportedFor(session: CostUsage, model: string): number | undefined {
  if (session.reported.kind === 'missing') return undefined
  const { byModel } = session.reported.cost
  const exact = byModel[model]
  if (exact !== undefined) return exact
  const key = modelKey(model)
  const found = Object.entries(byModel).find(([name]) => modelKey(name) === key)
  return found?.[1]
}

const byBucket = (a: UsageBucket, b: UsageBucket): number =>
  a.day.localeCompare(b.day) || a.model.localeCompare(b.model) || a.effort.localeCompare(b.effort)

function sessionRows(context: CostContext, session: CostUsage): Row[] {
  const rows = bucketRows(context, session)
  // Im Zeitraum zählt eine Session ohne Tokens darin nicht, wie in den Summen.
  if (context.days && !rows.length) return rows
  return [...rows, ...reportedOnlyRows(context, session, rows)]
}

/** Gemeldete Modelle, zu denen keine Zeile der Session passt. */
function reportedOnlyRows(context: CostContext, session: CostUsage, rows: readonly Row[]): Row[] {
  if (session.reported.kind === 'missing') return []
  const listed = new Set(rows.map((row) => modelKey(String(row.model))))
  const shared = sessionCells(context, session)
  return Object.entries(session.reported.cost.byModel)
    .filter(([model]) => !listed.has(modelKey(model)))
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([model, value]) => ({ ...shared, ...NO_BUCKET, model, reported_usd: usd(value) }))
}

const NO_BUCKET: Record<BucketColumn, Cell> = {
  model: undefined,
  requested_model: undefined,
  effort: undefined,
  day: undefined,
  input_tokens: undefined,
  output_tokens: undefined,
  cache_write_tokens: undefined,
  cache_read_tokens: undefined,
  reported_usd: undefined,
  estimated_usd: undefined
}

function bucketRows(context: CostContext, session: CostUsage): Row[] {
  const shared = sessionCells(context, session)
  const reportedModels = new Set<string>()
  return bucketsInRange(context, session)
    .toSorted(byBucket)
    .map((bucket): Row => {
      const { tokens } = bucket
      const estimate = estimateBucket(context.table, bucket, session.route.provider)
      const first = !reportedModels.has(bucket.model)
      reportedModels.add(bucket.model)
      const reported = first ? reportedFor(session, bucket.model) : undefined
      return {
        ...shared,
        model: bucket.model,
        requested_model: bucket.requestedModel,
        effort: bucket.effort,
        day: bucket.day,
        input_tokens: tokens.input,
        output_tokens: tokens.output,
        cache_write_tokens: tokens.cacheWrite5m + tokens.cacheWrite1h,
        cache_read_tokens: tokens.cacheRead,
        reported_usd: reported === undefined ? undefined : usd(reported),
        estimated_usd: estimate.kind === 'estimated' ? usd(estimate.usd) : undefined
      }
    })
}

/** Der Text der Datei für die Sessions `ids` im Zeitraum, nach Beginn der Session. */
export function costsCsv(context: CostContext, ids: readonly SessionId[]): string {
  const sessions = ids
    .flatMap((id) => context.usage.get(id) ?? [])
    .toSorted((a, b) => (a.startedAt ?? '').localeCompare(b.startedAt ?? '') || a.sessionId.localeCompare(b.sessionId))
  const lines = [CSV_COLUMNS.join(',')]
  for (const session of sessions)
    for (const row of sessionRows(context, session))
      lines.push(CSV_COLUMNS.map((column) => cell(row[column])).join(','))
  return `${lines.join('\r\n')}\r\n`
}

/** Was nach „CSV exportieren“ ruhig dasteht; Abbrechen zeigt nichts. */
export type CostExportNotice = { kind: 'saved' } | { kind: 'failed'; reason: 'denied' | 'io' | 'unknown' }

export function exportNoticeText(notice: CostExportNotice): string {
  const words = m().costs.page.export
  if (notice.kind === 'saved') return words.saved
  return notice.reason === 'unknown' ? words.unknown : words.failed[notice.reason]
}
