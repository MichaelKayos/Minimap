/**
 * Ein kleiner Ordner für die Tests der Übersicht „Kosten“ (kosten/06), heute 2026-12-19:
 * `a` (gestern, Opus, an #06 und #07), `b` (am 1. Dezember, an #06), `c` (gestern, ein
 * Modell ohne Preis, an board/01) und `d` (im Oktober, ohne Ticket).
 * Opus 4.5 kostet 5 $ Eingabe, 25 $ Ausgabe und 0,50 $ Cache lesen je Million Tokens;
 * `dayBuckets` legt viermal die Eingabe als Cache lesen dazu.
 */
import type { CostData, CostSession } from '../../src/shared/costs/cost-data'
import { costDataWith, costMetrics, costSession, dayBuckets, type CostBoard } from './cost-data'

export const OPUS = 'claude-opus-4-5-20251101'

function folderSessions(): CostSession[] {
  return [
    costSession('a', {
      own: dayBuckets(OPUS, ['2026-12-18', 1_000_000, 100_000]),
      startedAt: '2026-12-18T08:00:00Z',
      endedAt: '2026-12-18T09:00:00Z',
      runtime: { ms: 3_600_000, source: 'reported' },
      modelTime: 1_200_000,
      reported: { kind: 'own', cost: { totalCostUSD: 12, byModel: { [OPUS]: 12 }, hasUnknownModelCost: false } },
      metrics: costMetrics({
        tools: { Read: 10, Edit: 4 },
        failedTools: { Edit: 1 },
        changedFiles: ['src/a.ts'],
        prompts: 3,
        turns: 3,
        compactions: { auto: 1 },
        reported: { kind: 'own', metrics: { linesAdded: 40, linesRemoved: 2 } }
      })
    }),
    costSession('b', {
      own: dayBuckets(OPUS, ['2026-12-01', 200_000, 0]),
      startedAt: '2026-12-01T10:00:00Z',
      runtime: { ms: 60_000, source: 'timestamps' }
    }),
    costSession('c', { own: dayBuckets('claude-neu-1', ['2026-12-18', 100_000, 0]) }),
    costSession('d', { own: dayBuckets(OPUS, ['2026-10-01', 100_000, 0]) })
  ]
}

/** Das Board; `more` hängt weitere Sessions an #06. */
function folderBoard(more: string[] = []): CostBoard {
  return {
    tickets: [
      {
        path: 'kosten/06.md',
        feature: 'kosten',
        type: 'task',
        sessions: ['a', 'b', ...more],
        title: 'Übersicht',
        number: '06'
      },
      { path: 'kosten/07.md', feature: 'kosten', type: 'bug', sessions: ['a'], title: 'Seiten', number: '07' },
      { path: 'board/01.md', feature: 'board', sessions: ['c'], title: 'Spalten', number: '01' }
    ],
    features: [
      { id: 'kosten', epic: 'analytics', title: 'Kosten und Analytics' },
      { id: 'board', title: 'Workflow-Board' }
    ],
    epics: [{ id: 'analytics', title: 'Analytics' }]
  }
}

export function folderData(fields: Partial<CostData> = {}): CostData {
  return costDataWith(folderSessions(), folderBoard(), fields)
}

/**
 * Der Ordner mit der Momentaufnahme eines anderen Rechners (kosten/09): `t` (gestern, 2 Mio. Eingabe, also 14 $,
 * an #06, fünf Dateien nur gezählt) und `a`, die dieser Rechner selbst kennt; `a` zählt darum nur einmal.
 */
export function teamFolderData(): CostData {
  const shared = costSession('t', {
    own: dayBuckets(OPUS, ['2026-12-18', 2_000_000, 0]),
    metrics: costMetrics({ unlisted: { changedFiles: 5, prs: 1 } })
  })
  const merged = costDataWith([...folderSessions(), shared], folderBoard(['t']))
  return {
    ...folderData(),
    team: {
      machines: [{ name: 'kollege', writtenAt: '2026-12-18T20:00:00Z', sessions: 1 }],
      sessions: [shared],
      assignment: merged.assignment,
      names: merged.names
    }
  }
}
