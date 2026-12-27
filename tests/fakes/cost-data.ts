/**
 * Bausteine für den Stoff der Ansicht „Kosten“ (kosten/06): Sessions mit
 * Verbrauch (`SessionUsage`) und ein leerer Stand (`CostData`) für die Fake-API.
 * Den vollen Stand baut `costDataOf`, wie im Hauptprozess.
 */
import { entryPath } from '../../src/shared/brands'
import type { SessionMetrics } from '../../src/shared/claude-data/session-metrics'
import type { SessionUsage } from '../../src/shared/claude-data/usage-session'
import { addBucket, noTokens, type TokenCounts, type UsageBuckets } from '../../src/shared/claude-data/usage-sums'
import { assignCosts } from '../../src/shared/costs/assignment'
import type { CostData, CostSession, SharedLinks } from '../../src/shared/costs/cost-data'
import type { SharedSession } from '../../src/shared/costs/team-snapshot'
import { PRICES_AS_OF } from '../../src/shared/costs/prices'
import { sid, sids } from './session-id'

export function costMetrics(fields: Partial<SessionMetrics> = {}): SessionMetrics {
  return {
    tools: {},
    failedTools: {},
    changedFiles: [],
    outsideFiles: 0,
    prompts: 0,
    turns: 0,
    turnMs: 0,
    compactions: {},
    skills: {},
    webSearches: 0,
    webFetches: 0,
    prs: [],
    worktree: false,
    subagents: 0,
    subagentTypes: {},
    reported: { kind: 'missing' },
    ...fields
  }
}

/** Summen eines Modells je Tag: `[Tag, Eingabe, Ausgabe]`. */
export function dayBuckets(model: string, ...days: [string, number, number][]): UsageBuckets {
  const out: UsageBuckets = {}
  for (const [day, input, output] of days) {
    const tokens: TokenCounts = { ...noTokens(), input, output, cacheRead: input * 4, answers: 1 }
    addBucket(out, { model, effort: 'high', day, tokens })
  }
  return out
}

/** Eine Session mit Verbrauch; `buckets` ist die Summe aus `own` und `subagents`. */
export function sessionUsage(
  id: string,
  fields: Partial<Omit<SessionUsage, 'sessionId'>> & { own?: UsageBuckets } = {}
): SessionUsage {
  const own = fields.own ?? {}
  const subagents = fields.subagents ?? {}
  const buckets: UsageBuckets = {}
  for (const one of [own, ...Object.values(subagents)])
    for (const bucket of Object.values(one)) addBucket(buckets, bucket)
  return {
    reported: { kind: 'missing' },
    route: { provider: 'anthropic', credential: 'login' },
    transcriptMissing: false,
    metrics: costMetrics(),
    ownMetrics: costMetrics(),
    subagentMetrics: {},
    ...fields,
    sessionId: sid(id),
    own,
    subagents,
    buckets
  }
}

/** Ein Ordner ohne Sessions, wie die Fake-API ihn ohne Vorgabe meldet. */
export function emptyCostData(fields: Partial<CostData> = {}): CostData {
  return {
    revision: 1,
    root: '.scratch',
    timeZone: 'Europe/Berlin',
    today: '2026-12-19',
    book: { state: 'stored' },
    prices: { own: [], invalid: false, builtInAsOf: PRICES_AS_OF },
    sessions: [],
    assignment: {
      folder: [],
      tickets: {},
      features: {},
      epics: {},
      withoutEpic: { features: [], sessions: [] },
      types: {},
      withoutTicket: [],
      sessions: {}
    },
    names: { features: {}, tickets: {}, epics: {}, sessions: {} },
    running: [],
    ...fields
  }
}

/** Eine Session des Stoffs (`CostSession`) mit Summen nur aus ihrem Transkript. */
export function costSession(
  id: string,
  fields: Partial<Omit<CostSession, 'sessionId' | 'own'>> & { own?: UsageBuckets } = {}
): CostSession {
  const { own = {}, ...rest } = fields
  return {
    subagents: [],
    reported: { kind: 'missing' },
    route: { provider: 'anthropic', credential: 'login' },
    transcriptMissing: false,
    metrics: costMetrics(),
    ...rest,
    sessionId: sid(id),
    own: Object.values(own)
  }
}

export interface CostBoard {
  tickets?: { path: string; feature: string; type?: string; sessions: string[]; title?: string; number?: string }[]
  features?: { id: string; epic?: string; sessions?: string[]; title?: string }[]
  epics?: { id: string; title: string }[]
  /** Mit einem Epic verknüpfte Sessions (kosten/13). */
  epicLinks?: Record<string, string[]>
  /** Nach der gestarteten Session die startende. */
  startedFrom?: Record<string, string>
}

/** Der Stoff der Ansicht mit einer Zuordnung wie im Hauptprozess (`assignCosts`) über ein kleines Board. */
export function costDataWith(
  sessions: CostSession[],
  board: CostBoard = {},
  fields: Partial<Omit<CostData, 'sessions' | 'assignment'>> = {}
): CostData {
  const tickets = board.tickets ?? []
  const features = board.features ?? []
  const epics = board.epics ?? []
  const assignment = assignCosts({
    sessions: sessions.map(({ sessionId }) => sessionId),
    tickets: tickets.map(({ path, feature, type = '', sessions: ids }) => ({
      path: entryPath(path),
      feature,
      type,
      sessions: sids(...ids)
    })),
    features: features.map(({ id, epic = '', sessions: ids = [] }) => ({ id, epic, sessions: sids(...ids) })),
    epics: epics.map(({ id, title }) => ({ id, title, description: '', features: [] })),
    epicLinks: Object.fromEntries(Object.entries(board.epicLinks ?? {}).map(([epic, ids]) => [epic, sids(...ids)])),
    startedFrom: Object.fromEntries(Object.entries(board.startedFrom ?? {}).map(([id, from]) => [id, sid(from)]))
  })
  const base = emptyCostData()
  return {
    ...base,
    sessions,
    assignment,
    names: {
      features: Object.fromEntries(features.map(({ id, title = id }) => [id, { title }])),
      tickets: Object.fromEntries(
        tickets.map(({ path, title = path, number = '01' }) => [path, { title, number, status: 'open' }])
      ),
      epics: Object.fromEntries(epics.map(({ id, title }) => [id, { title }])),
      sessions: {}
    },
    ...fields
  }
}

/** Eine Session aus der Momentaufnahme eines anderen Rechners (kosten/09): 1000 Eingabe- und 100 Ausgabe-Tokens am 18. Dezember. */
export function sharedSession(id: string, links: Partial<SharedLinks> = {}): SharedSession {
  return {
    sessionId: sid(id),
    own: Object.values(dayBuckets('claude-x', ['2026-12-18', 1000, 100])),
    subagents: [],
    reported: { kind: 'missing' },
    route: { provider: 'anthropic', credential: 'login' },
    metrics: {
      ...costMetrics(),
      changedFiles: 3,
      prs: 1
    },
    links: { tickets: [], features: [], epics: [], ...links }
  }
}
