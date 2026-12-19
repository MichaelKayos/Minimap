import { describe, expect, it } from 'vitest'
import type { SessionMetrics } from '@src/shared/claude-data/session-metrics'
import type { CostState } from '@src/shared/claude-data/usage-line'
import type { ReportedUsage, SessionUsage } from '@src/shared/claude-data/usage-session'
import { addBucket, noTokens, UNKNOWN, type UsageBuckets } from '@src/shared/claude-data/usage-sums'
import { sumSessions, usageById } from '@src/shared/costs/cost-sum'
import { sid } from '@tests/fakes/session-id'

const A = sid('a')
const B = sid('b')
const C = sid('c')

function metrics(fields: Partial<SessionMetrics> = {}): SessionMetrics {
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

function buckets(...days: [string, number][]): UsageBuckets {
  const out: UsageBuckets = {}
  for (const [day, input] of days)
    addBucket(out, { model: 'claude-x', effort: UNKNOWN, day, tokens: { ...noTokens(), input, answers: 1 } })
  return out
}

function cost(totalCostUSD: number, fields: Partial<CostState> = {}): CostState {
  return { totalCostUSD, byModel: { 'claude-x': totalCostUSD }, hasUnknownModelCost: false, ...fields }
}

function usage(id: string, fields: Partial<SessionUsage> = {}): SessionUsage {
  const reported: ReportedUsage = { kind: 'missing' }
  return {
    sessionId: sid(id),
    buckets: {},
    own: {},
    subagents: {},
    reported,
    route: { provider: UNKNOWN, credential: UNKNOWN },
    transcriptMissing: false,
    metrics: metrics(),
    ownMetrics: metrics(),
    subagentMetrics: {},
    ...fields
  }
}

const sessions = usageById([
  usage('a', {
    buckets: buckets(['2026-12-01', 10], ['2026-12-05', 5]),
    startedAt: '2026-12-01T08:00:00Z',
    endedAt: '2026-12-05T09:00:00Z',
    reported: { kind: 'own', cost: cost(1.5, { totalDuration: 1000, totalAPIDuration: 400 }) },
    runtime: { ms: 1000, source: 'reported' },
    modelTime: 400,
    metrics: metrics({ tools: { Edit: 2 }, changedFiles: ['src/x.ts'], prompts: 1 })
  }),
  usage('b', {
    buckets: buckets(['2026-12-05', 7]),
    startedAt: '2026-12-05T10:00:00Z',
    endedAt: '2026-12-05T11:00:00Z',
    reported: { kind: 'includes-origin', cost: cost(0.5, { hasUnknownModelCost: true }), origin: A },
    runtime: { ms: 3_600_000, source: 'timestamps' },
    transcriptMissing: true,
    metrics: metrics({ tools: { Edit: 1, Bash: 1 }, changedFiles: ['src/x.ts', 'src/y.ts'], prompts: 2 })
  }),
  usage('c')
])

describe('Summe über Sessions', () => {
  it('faltet Tokens, gemeldete Kosten, Dauer, Zeitraum und Kennzahlen, jede Session einmal', () => {
    const sum = sumSessions([A, B, A], sessions)
    expect(sum.sessions).toBe(2)
    expect(Object.values(sum.buckets).map((bucket) => [bucket.day, bucket.tokens.input])).toEqual([
      ['2026-12-01', 10],
      ['2026-12-05', 12]
    ])
    expect(sum.reported).toEqual({
      costUSD: 2,
      byModel: { 'claude-x': 2 },
      hasUnknownModelCost: true,
      kinds: { own: 1, 'includes-origin': 1 }
    })
    expect(sum.runtime).toEqual({ ms: 3_601_000, fromTimestamps: 1, missing: 0 })
    expect(sum.modelTime).toEqual({ ms: 400, missing: 1 })
    expect(sum.startedAt).toBe('2026-12-01T08:00:00Z')
    expect(sum.endedAt).toBe('2026-12-05T11:00:00Z')
    expect(sum.transcriptMissing).toBe(1)
    expect(sum.metrics).toMatchObject({ sessions: 2, tools: { Edit: 3, Bash: 1 }, prompts: 3 })
    expect(sum.metrics.changedFiles).toEqual(['src/x.ts', 'src/y.ts'])
  })

  it('zählt eine Session ohne gemeldete Kosten und ohne Dauer als fehlend', () => {
    const sum = sumSessions([C], sessions)
    expect(sum.reported).toEqual({ costUSD: 0, byModel: {}, hasUnknownModelCost: false, kinds: { missing: 1 } })
    expect(sum.runtime).toEqual({ ms: 0, fromTimestamps: 0, missing: 1 })
    expect(sum.startedAt).toBeUndefined()
  })

  it('übergeht IDs ohne Verbrauch', () => {
    expect(sumSessions([sid('z')], sessions).sessions).toBe(0)
  })

  it('nimmt mit einem Zeitraum nur dessen Tage und nur Sessions mit Tokens darin', () => {
    const sum = sumSessions([A, B, C], sessions, { days: (day) => day >= '2026-12-05' })
    expect(sum.sessions).toBe(2)
    expect(Object.values(sum.buckets).map((bucket) => [bucket.day, bucket.tokens.input])).toEqual([['2026-12-05', 12]])
    expect(sumSessions([A], sessions, { days: (day) => day < '2026-11-01' }).sessions).toBe(0)
  })
})
