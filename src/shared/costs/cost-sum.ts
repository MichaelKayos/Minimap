/**
 * Die Summe einer Menge von Sessions (kosten/04): Tokens als Summen je Modell,
 * Effort und Tag (Preise aus kosten/03 und Tagesfilter greifen darauf, Geld
 * entsteht hier nicht), gemeldete Kosten mit ihrer Art, Laufzeit, Modellzeit,
 * Beginn und Ende und die Kennzahlen aus kosten/12. Jede Session zählt einmal.
 */
import type { SessionId } from '../brands'
import { sumMetrics, type MetricsSum } from '../claude-data/session-metrics'
import type { ReportedUsage, SessionUsage } from '../claude-data/usage-session'
import { addBucket, type UsageBuckets } from '../claude-data/usage-sums'

/** Gemeldete Kosten über die Sessions; `kinds` zählt die Sessions je Art (`own`, `missing` …). */
interface ReportedSum {
  costUSD: number
  byModel: Record<string, number>
  hasUnknownModelCost: boolean
  kinds: Partial<Record<ReportedUsage['kind'], number>>
}

export interface CostSum {
  sessions: number
  buckets: UsageBuckets
  reported: ReportedSum
  /** Laufzeit; `fromTimestamps` Sessions ohne `cost-state`, `missing` Sessions ganz ohne. */
  runtime: { ms: number; fromTimestamps: number; missing: number }
  /** Modellzeit, nur gemeldet; `missing` Sessions ohne. */
  modelTime: { ms: number; missing: number }
  startedAt?: string
  endedAt?: string
  /** Sessions, deren Transkript gelöscht ist. */
  transcriptMissing: number
  metrics: MetricsSum
}

interface SumOptions {
  /**
   * Nur Tage, für die das gilt (`JJJJ-MM-TT`, kosten/06). Eine Session ohne
   * Tokens an diesen Tagen fällt weg; die übrigen zählen mit ihren gemeldeten
   * Kosten, Dauern und Kennzahlen ganz, denn die gibt es nicht je Tag.
   */
  days?: (day: string) => boolean
}

/** Was `sumSessions` von einer Session liest: auch der schlanke Stoff der Ansicht (`CostUsage`, kosten/06). */
type SummedSession = Pick<
  SessionUsage,
  | 'sessionId'
  | 'buckets'
  | 'reported'
  | 'runtime'
  | 'modelTime'
  | 'startedAt'
  | 'endedAt'
  | 'transcriptMissing'
  | 'metrics'
>

/** Die Sessions nach ID, für `sumSessions`. */
export function usageById<S extends SummedSession>(sessions: readonly S[]): ReadonlyMap<string, S> {
  return new Map(sessions.map((one) => [one.sessionId, one]))
}

function inDays(buckets: UsageBuckets, days: ((day: string) => boolean) | undefined): UsageBuckets {
  if (!days) return buckets
  return Object.fromEntries(Object.entries(buckets).filter(([, bucket]) => days(bucket.day)))
}

/** Die Summe der Sessions `ids`; IDs ohne Verbrauch fallen weg. */
export function sumSessions(
  ids: Iterable<SessionId>,
  usage: ReadonlyMap<string, SummedSession>,
  { days }: SumOptions = {}
): CostSum {
  const picked: { session: SummedSession; buckets: UsageBuckets }[] = []
  for (const id of new Set(ids)) {
    const session = usage.get(id)
    if (!session) continue
    const buckets = inDays(session.buckets, days)
    if (days && !Object.keys(buckets).length) continue
    picked.push({ session, buckets })
  }
  const sum: CostSum = {
    sessions: picked.length,
    buckets: {},
    reported: { costUSD: 0, byModel: {}, hasUnknownModelCost: false, kinds: {} },
    runtime: { ms: 0, fromTimestamps: 0, missing: 0 },
    modelTime: { ms: 0, missing: 0 },
    transcriptMissing: 0,
    metrics: sumMetrics(picked.map(({ session }) => session))
  }
  for (const { session, buckets } of picked) {
    for (const bucket of Object.values(buckets)) addBucket(sum.buckets, bucket)
    addReported(sum.reported, session.reported)
    addTimes(sum, session)
    if (session.transcriptMissing) sum.transcriptMissing++
  }
  return sum
}

function addReported(sum: ReportedSum, reported: ReportedUsage): void {
  sum.kinds[reported.kind] = (sum.kinds[reported.kind] ?? 0) + 1
  if (reported.kind === 'missing') return
  sum.costUSD += reported.cost.totalCostUSD
  for (const [model, value] of Object.entries(reported.cost.byModel))
    sum.byModel[model] = (sum.byModel[model] ?? 0) + value
  if (reported.cost.hasUnknownModelCost) sum.hasUnknownModelCost = true
}

function addTimes(sum: CostSum, session: SummedSession): void {
  if (session.runtime) {
    sum.runtime.ms += session.runtime.ms
    if (session.runtime.source === 'timestamps') sum.runtime.fromTimestamps++
  } else sum.runtime.missing++
  if (session.modelTime === undefined) sum.modelTime.missing++
  else sum.modelTime.ms += session.modelTime
  const { startedAt, endedAt } = session
  if (startedAt !== undefined && (sum.startedAt === undefined || Date.parse(startedAt) < Date.parse(sum.startedAt)))
    sum.startedAt = startedAt
  if (endedAt !== undefined && (sum.endedAt === undefined || Date.parse(endedAt) > Date.parse(sum.endedAt)))
    sum.endedAt = endedAt
}
