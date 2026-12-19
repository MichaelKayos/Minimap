/**
 * Ein Ordner für die Kostenseiten (kosten/07), heute 2026-12-19, aufbauend auf `cost-folder.ts`:
 * `a` (gestern, Opus, an #06 und #07, mit Subagenten und gemeldetem Betrag), `b` (am 1. Dezember,
 * an #06), `e` (gestartet aus `a`, erbt dessen Tickets), `f` (mit dem Epic „Analytics“ verknüpft),
 * `g` (am Feature „Kosten“ selbst), `c` (board/01, Modell ohne Preis) und `x` (ohne Ticket,
 * aus VS Code). Opus 4.5 kostet 5 $ Eingabe, 25 $ Ausgabe und 0,50 $ Cache lesen je Million.
 */
import type { CostData } from '../../src/shared/costs/cost-data'
import { costDataWith, costMetrics, costSession, dayBuckets } from './cost-data'
import { OPUS } from './cost-folder'

export function scopeData(fields: Partial<CostData> = {}): CostData {
  const sessions = [
    costSession('a', {
      own: dayBuckets(OPUS, ['2026-12-17', 400_000, 40_000], ['2026-12-18', 600_000, 60_000]),
      subagents: Object.values(dayBuckets('claude-haiku-4-5', ['2026-12-18', 100_000, 10_000])),
      startedAt: '2026-12-17T08:00:00Z',
      endedAt: '2026-12-18T09:00:00Z',
      runtime: { ms: 3_600_000, source: 'reported' },
      modelTime: 1_200_000,
      reported: { kind: 'own', cost: { totalCostUSD: 12, byModel: { [OPUS]: 12 }, hasUnknownModelCost: false } },
      metrics: costMetrics({
        tools: { Read: 10, Edit: 4, mcp__minimap__board: 1 },
        failedTools: { Edit: 1 },
        changedFiles: ['src/a.ts', 'src/b.ts'],
        outsideFiles: 1,
        prompts: 3,
        turns: 4,
        turnMs: 600_000,
        compactions: { auto: 1 },
        skills: { tdd: 2 },
        webSearches: 2,
        webFetches: 1,
        prs: [{ number: 118, url: 'https://example.invalid/pr/118', repository: 'team/minimap' }],
        worktree: true,
        subagents: 2,
        subagentTypes: { Explore: 2 },
        reported: { kind: 'own', metrics: { linesAdded: 40, linesRemoved: 2, toolMs: 90_000 } }
      })
    }),
    costSession('b', {
      own: dayBuckets(OPUS, ['2026-12-01', 200_000, 0]),
      startedAt: '2026-12-01T10:00:00Z',
      runtime: { ms: 60_000, source: 'timestamps' },
      metrics: costMetrics({ changedFiles: ['src/a.ts'], tools: { Edit: 1 } })
    }),
    costSession('e', { own: dayBuckets(OPUS, ['2026-12-18', 100_000, 0]) }),
    costSession('f', { own: dayBuckets(OPUS, ['2026-12-18', 100_000, 0]) }),
    costSession('g', { own: dayBuckets(OPUS, ['2026-12-18', 100_000, 0]), transcriptMissing: true }),
    costSession('c', { own: dayBuckets('claude-neu-1', ['2026-12-18', 100_000, 0]) }),
    costSession('x', { own: dayBuckets(OPUS, ['2026-12-18', 100_000, 0]) })
  ]
  const data = costDataWith(
    sessions,
    {
      tickets: [
        {
          path: 'kosten/06.md',
          feature: 'kosten',
          type: 'task',
          sessions: ['a', 'b'],
          title: 'Übersicht',
          number: '06'
        },
        { path: 'kosten/07.md', feature: 'kosten', type: 'bug', sessions: ['a'], title: 'Seiten', number: '07' },
        { path: 'board/01.md', feature: 'board', sessions: ['c'], title: 'Spalten', number: '01' }
      ],
      features: [
        { id: 'kosten', epic: 'analytics', title: 'Kosten und Analytics', sessions: ['g'] },
        { id: 'board', title: 'Workflow-Board' }
      ],
      epics: [{ id: 'analytics', title: 'Analytics' }],
      epicLinks: { analytics: ['f'] },
      startedFrom: { e: 'a' }
    },
    fields
  )
  data.names.sessions = {
    a: { title: 'Kosten bauen', status: 'running', origin: 'cli', location: 'app' },
    b: { title: 'Übersicht prüfen', status: 'ended' },
    e: { title: 'Nebenarbeit', status: 'free' },
    x: { title: 'Fremd', status: 'ended', origin: 'vscode' }
  }
  return data
}
