/**
 * Beispieldaten der Ansicht „Kosten“ (kosten/06) für `npm run dev:web` und die
 * Clickdummy-Werkbank: Verbrauch für die Beispiel-Sessions, zugeordnet wie im
 * Hauptprozess (`costDataOf`) über das Beispiel-Board. Eine Session mit
 * Subagenten, eine mit gemeldeten Kosten, eine ohne Ticket, eine mit einem
 * Modell ohne Preis, eine mit gelöschtem Transkript.
 */
import { contract } from '../../src/shared/contract'
import { costDataOf, ownPricesOf } from '../../src/shared/costs/cost-data'
import { editPrices } from '../../src/shared/costs/price-edit'
import { readPriceFile } from '../../src/shared/costs/price-file'
import type { Session } from '../../src/shared/session'
import type { WorkflowConfig, WorkflowSnapshot } from '../../src/shared/workflow/model'
import { costMetrics, dayBuckets, sessionUsage } from '../fakes/cost-data'
import type { createFakeTransport } from '../support/fake-transport'

const OPUS = 'claude-opus-4-5-20251101'
const SONNET = 'claude-sonnet-4-5-20250929'

function usage() {
  return [
    sessionUsage('sitzung-1', {
      own: dayBuckets(OPUS, ['2026-12-03', 42_000, 9_000], ['2026-12-08', 18_000, 4_200]),
      subagents: { explore: dayBuckets(SONNET, ['2026-12-08', 60_000, 3_000]) },
      startedAt: '2026-12-03T08:10:00Z',
      endedAt: '2026-12-08T07:30:00Z',
      reported: {
        kind: 'own',
        cost: { totalCostUSD: 4.12, byModel: { [OPUS]: 3.4, [SONNET]: 0.72 }, hasUnknownModelCost: false }
      },
      runtime: { ms: 2_940_000, source: 'reported' },
      modelTime: 1_210_000,
      metrics: costMetrics({
        tools: { Read: 31, Edit: 12, Bash: 9 },
        failedTools: { Bash: 2 },
        changedFiles: ['src/anmeldung/formular.ts', 'tests/formular.test.ts'],
        prompts: 6,
        turns: 6,
        subagents: 1,
        subagentTypes: { Explore: 1 },
        reported: { kind: 'own', metrics: { linesAdded: 184, linesRemoved: 37 } }
      })
    }),
    sessionUsage('sitzung-5', {
      own: dayBuckets(SONNET, ['2026-12-08', 25_000, 6_000]),
      startedAt: '2026-12-08T05:00:00Z',
      endedAt: '2026-12-08T05:40:00Z',
      runtime: { ms: 2_400_000, source: 'timestamps' }
    }),
    sessionUsage('sitzung-6', {
      own: dayBuckets(OPUS, ['2026-11-24', 12_000, 2_500]),
      startedAt: '2026-11-24T13:00:00Z',
      endedAt: '2026-11-24T13:25:00Z',
      runtime: { ms: 1_500_000, source: 'timestamps' },
      transcriptMissing: true
    }),
    sessionUsage('sitzung-7', {
      own: dayBuckets('claude-neu-1', ['2026-12-07', 8_000, 1_000]),
      startedAt: '2026-12-07T09:00:00Z',
      endedAt: '2026-12-07T09:05:00Z',
      runtime: { ms: 300_000, source: 'timestamps' }
    }),
    sessionUsage('sitzung-9', {
      own: dayBuckets(SONNET, ['2026-12-05', 5_000, 800]),
      startedAt: '2026-12-05T16:00:00Z',
      endedAt: '2026-12-05T16:03:00Z',
      runtime: { ms: 180_000, source: 'timestamps' }
    })
  ]
}

/** Beantwortet `costs.*` aus dem Beispiel-Board und den Beispiel-Sessions. */
export function sampleCosts(
  fake: ReturnType<typeof createFakeTransport>,
  { board, sessions, config }: { board: WorkflowSnapshot; sessions: Session[]; config: WorkflowConfig }
): void {
  let revision = 0
  // Die eigenen Preise des Beispiels, nur im Speicher (kosten/08).
  let stored: Record<string, unknown> | undefined
  fake.answer(contract.costs.prices, () => ownPricesOf(readPriceFile(stored)))
  fake.answer(contract.costs.setPrices, (edit) => {
    const next = editPrices(stored, edit)
    if ('reason' in next) return { kind: 'failed', reason: next.reason }
    stored = next.content
    return { kind: 'saved' }
  })
  fake.answer(contract.costs.snapshot, () => ({
    ...costDataOf({
      usage: usage(),
      book: { state: 'stored' },
      timeZone: 'Europe/Berlin',
      board,
      epics: config.epics,
      epicLinks: {},
      sessions,
      prices: readPriceFile(stored),
      now: new Date(Date.UTC(2026, 11, 9, 9))
    }),
    revision: ++revision
  }))
  fake.answer(contract.costs.watch, () => undefined)
  fake.answer(contract.costs.exportCsv, () => ({ kind: 'saved' }))
  fake.answer(contract.costs.saveTeamSnapshot, () => ({ kind: 'saved', file: '.minimap/usage/rechner.json' }))
  fake.answer(contract.costs.machineLabel, () => ({ label: 'Rechner' }))
  fake.answer(contract.costs.renameMachine, ({ label }) => ({ kind: 'saved', label: label.trim() }))
}
