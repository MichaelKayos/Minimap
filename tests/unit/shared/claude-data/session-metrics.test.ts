import { describe, expect, it } from 'vitest'
import lines from '@fixtures/claude-data/metrics.json'
import { sessionIdFrom, type SessionId } from '@src/shared/brands'
import { sessionMetrics, sumMetrics, type PathScope } from '@src/shared/claude-data/session-metrics'
import { emptyFileUsage, takeUsageLines, type FileUsage } from '@src/shared/claude-data/usage-file'
import { subagentMetaOf } from '@src/shared/claude-data/usage-metrics'
import { sessionUsage, type SessionRead, type UsageState } from '@src/shared/claude-data/usage-session'
import { dayReader, UNKNOWN } from '@src/shared/claude-data/usage-sums'

type Name = keyof typeof lines
const ORIGIN = sessionIdFrom('00000000-0000-4000-8000-000000000001')!
const FORK = sessionIdFrom('00000000-0000-4000-8000-000000000002')!

const scope: PathScope = {
  environment: '/work/demo',
  worktrees: ['/work/demo/.claude/worktrees/x'],
  platform: 'posix'
}

/** Liest Dateien nacheinander mit gemeinsamer Doppelungsprüfung, wie der Leser. */
function fileReader() {
  const seen = new Map<string, string>()
  return (file: string, ...names: Name[]): FileUsage => {
    const usage = emptyFileUsage()
    const text = names.map((name) => JSON.stringify(lines[name]) + '\n').join('')
    takeUsageLines(usage, text, { seen, file, dayOf: dayReader('UTC') })
    return usage
  }
}

const MAIN: Name[] = [
  'prompt',
  'editUse',
  'editOk',
  'worktreeWriteUse',
  'worktreeWriteOk',
  'outsideWriteUse',
  'outsideWriteOk',
  'mcpUse',
  'mcpOk',
  'webAnswer',
  'turn',
  'prLink',
  'costState'
]

describe('Kennzahlen je Session', () => {
  it('addiert die Subagenten zur Session und hält sie einzeln abrufbar, mit Zahl je Typ', () => {
    const file = fileReader()
    const { metrics, own, subagents } = sessionMetrics(
      {
        main: file('s', ...MAIN),
        subagents: {
          a1: {
            usage: file('s/a1', 'subagentUse', 'subagentOk', 'subagentPrompt'),
            meta: subagentMetaOf(lines.metaExplore)!
          },
          b2: { usage: file('s/b2', 'subagentOtherUse', 'subagentOtherOk') }
        }
      },
      scope
    )
    expect(metrics).toMatchObject({
      tools: { Edit: 2, Write: 3, mcp__minimap__board_read: 1 },
      prompts: 1,
      turns: 1,
      turnMs: 12000,
      webSearches: 2,
      webFetches: 1,
      subagents: 2,
      subagentTypes: { Explore: 1, [UNKNOWN]: 1 },
      prs: [{ number: 118 }],
      worktree: false
    })
    expect(own.tools).toEqual({ Edit: 1, Write: 2, mcp__minimap__board_read: 1 })
    expect(subagents['a1']).toMatchObject({ agentType: 'Explore', tools: { Edit: 1 }, prompts: 0 })
    expect(subagents['b2']).toMatchObject({ agentType: UNKNOWN, changedFiles: ['src/d.ts'] })
  })

  it('nennt geänderte Dateien relativ zur Umgebung oder zum Worktree, jede einmal, und zählt die außerhalb nur', () => {
    const file = fileReader()
    const { metrics } = sessionMetrics(
      { main: file('s', ...MAIN), subagents: { a1: { usage: file('s/a1', 'subagentUse', 'subagentOk') } } },
      scope
    )
    // `src/a.ts` ist im Hauptordner, im Worktree und im Subagenten geändert: eine Datei.
    expect(metrics.changedFiles).toEqual(['src/a.ts'])
    expect(metrics.outsideFiles).toBe(1)
  })

  it('nimmt Worktrees aus `worktree-state` und `meta.json` als Wurzeln, auch wenn Git sie nicht mehr kennt', () => {
    const file = fileReader()
    const { metrics } = sessionMetrics(
      {
        main: file('s', 'worktreeEnter', 'worktreeWriteUseY', 'worktreeWriteOkY'),
        subagents: { a1: { usage: file('s/a1'), meta: subagentMetaOf(lines.metaWorktree)! } }
      },
      { ...scope, worktrees: [] }
    )
    expect(metrics).toMatchObject({ changedFiles: ['src/c.ts'], outsideFiles: 0, worktree: true })
  })

  it('übernimmt Zeilen und Zeiten aus `cost-state` und kennzeichnet ihr Fehlen', () => {
    const file = fileReader()
    expect(sessionMetrics({ main: file('s', ...MAIN), subagents: {} }, scope).metrics.reported).toEqual({
      kind: 'own',
      metrics: { linesAdded: 120, linesRemoved: 30, toolMs: 400, apiMsWithoutRetries: 800 }
    })
    expect(sessionMetrics({ main: file('t', 'prompt'), subagents: {} }, scope).metrics.reported).toEqual({
      kind: 'missing'
    })
    expect(sessionMetrics({ subagents: {} }, scope).metrics).toMatchObject({
      subagents: 0,
      reported: { kind: 'missing' }
    })
  })

  it('zieht bei einer Abzweigung den Ursprung ab, sonst „enthält Ursprung“', () => {
    const file = fileReader()
    const origin = file('o', 'prompt', 'editUse', 'editOk', 'costState')
    const fork = file('f', 'forkStart', 'forkCopiedUse', 'forkCopiedResult', 'forkUse', 'forkOk', 'forkCostState')
    const known = sessionMetrics({ main: fork, subagents: {}, origin }, scope).metrics
    expect(known.reported).toEqual({
      kind: 'without-origin',
      metrics: { linesAdded: 30, linesRemoved: 0, toolMs: 100, apiMsWithoutRetries: 200 }
    })
    expect(known).toMatchObject({ tools: { Write: 1 }, changedFiles: ['src/f.ts'] })
    expect(sessionMetrics({ main: fork, subagents: {} }, scope).metrics.reported).toMatchObject({
      kind: 'includes-origin',
      metrics: { linesAdded: 150 }
    })
  })

  it('zieht den Stand des Ursprungs ab, als die Abzweigung entstand, nicht seinen letzten', () => {
    const file = fileReader()
    const origin = file('o', 'prompt', 'editUse', 'editOk', 'costState')
    // Der Ursprung lief nach der Abzweigung weiter: eine spätere Antwort und eine größere `cost-state`.
    const later = {
      ...lines.editUse,
      timestamp: '2026-12-19T12:00:00.000Z',
      message: { ...lines.editUse.message, id: 'msg_spaeter' }
    }
    const laterState = { ...lines.costState, totalLinesAdded: 500, totalToolDuration: 2000 }
    takeUsageLines(origin, [later, laterState].map((line) => JSON.stringify(line) + '\n').join(''), {
      seen: new Map(),
      file: 'o',
      dayOf: dayReader('UTC')
    })
    const fork = file('f', 'forkStart', 'forkCopiedUse', 'forkCopiedResult', 'forkUse', 'forkOk', 'forkCostState')
    expect(sessionMetrics({ main: fork, subagents: {}, origin }, scope).metrics.reported).toEqual({
      kind: 'without-origin',
      metrics: { linesAdded: 30, linesRemoved: 0, toolMs: 100, apiMsWithoutRetries: 200 }
    })
  })

  it('stehen in `SessionUsage`, mit dem Ursprung aus dem Stand des Lesens', () => {
    const file = fileReader()
    const mark = { path: 'x', identity: '1:1', size: 0, offset: 0, head: '', headBytes: 0 }
    const read = (sessionId: SessionId, usage: FileUsage, subagents: SessionRead['subagents'] = {}): SessionRead => ({
      sessionId,
      main: { mark, usage },
      subagents,
      missing: false
    })
    const origin = read(ORIGIN, file('o', 'prompt', 'costState'))
    const fork = read(FORK, file('f', 'forkStart', 'forkCopiedUse', 'forkPrompt', 'forkCostState'), {
      a1: { mark, usage: file('f/a1', 'subagentUse'), meta: { agentType: 'Explore' } }
    })
    const state: UsageState = { sessions: { [ORIGIN]: origin, [FORK]: fork } }
    const usage = sessionUsage(state, fork, scope)
    expect(usage.metrics).toMatchObject({ prompts: 1, subagents: 1, reported: { kind: 'without-origin' } })
    expect(usage.ownMetrics.tools).toEqual({})
    expect(usage.subagentMetrics['a1']).toMatchObject({ agentType: 'Explore', tools: { Edit: 1 } })
  })
})

describe('Kennzahlen über mehrere Sessions', () => {
  // Zwei Leser: Die Fixtures teilen `message.id`s, echte Sessions nicht.
  const one = { sessionId: ORIGIN, ...sessionMetrics({ main: fileReader()('o', ...MAIN), subagents: {} }, scope) }
  const file = fileReader()
  const other = {
    sessionId: FORK,
    ...sessionMetrics(
      {
        main: file(
          'f',
          'prompt',
          'editUse',
          'editOk',
          'forkUse',
          'forkOk',
          'outsideWriteUse',
          'outsideWriteOk',
          'prLink',
          'prLinkOther',
          'worktreeEnter'
        ),
        subagents: { a1: { usage: file('f/a1', 'subagentUse'), meta: { agentType: 'Explore' } } }
      },
      scope
    )
  }

  it('zählt jede Session einmal und jede geänderte Datei je Pfad einmal', () => {
    const sum = sumMetrics([one, other, one])
    expect(sum).toMatchObject({
      sessions: 2,
      changedFiles: ['src/a.ts', 'src/f.ts'],
      outsideFiles: 2,
      prompts: 2,
      subagents: 1,
      subagentTypes: { Explore: 1 },
      worktreeSessions: 1,
      webSearches: 2
    })
    expect(sum.tools).toEqual({ Edit: 3, Write: 4, mcp__minimap__board_read: 1 })
    expect(sum.prs.map((pr) => pr.number)).toEqual([118, 7])
  })

  it('summiert gemeldete Werte nur über Sessions mit `cost-state` und zählt die übrigen', () => {
    const sum = sumMetrics([one, other])
    expect(sum).toMatchObject({ reportedSessions: 1, missingReported: 1, includesOrigin: 0 })
    expect(sum.reported).toEqual({ linesAdded: 120, linesRemoved: 30, toolMs: 400, apiMsWithoutRetries: 800 })
    expect(sumMetrics([]).reported).toEqual({})
  })
  it('zählt Dateien und Pull Requests aus Momentaufnahmen anderer Rechner nur als Zahl dazu (kosten/09)', () => {
    const shared = {
      ...other,
      sessionId: sessionIdFrom('00000000-0000-4000-8000-000000000003')!,
      metrics: { ...other.metrics, unlisted: { changedFiles: 4, prs: 2 } }
    }
    expect(sumMetrics([one, other]).unlisted).toBeUndefined()
    expect(sumMetrics([one, shared, shared]).unlisted).toEqual({ changedFiles: 4, prs: 2 })
  })
})
