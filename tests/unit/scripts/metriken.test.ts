// Die Rechnung hinter `npm run metriken` (infrastructure/28) und ihr Workflow.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import type { Pull, Report, Run, Sources } from '../../../scripts/lib/metriken.mjs'
import {
  coverageSummary,
  createdDates,
  metricsMarkdown,
  metricsOf,
  NOT_MEASURED,
  outages,
  pullOf,
  spread,
  stageHours,
  weeksUntil
} from '../../../scripts/lib/metriken.mjs'

const at = (time: string) => `2026-12-14T${time}:00Z`
const day = { from: at('00:00'), to: '2026-12-15T00:00:00Z' }
const pull = (more: Partial<Pull> = {}): Pull => ({
  number: 1,
  createdAt: at('08:00'),
  mergedAt: at('12:00'),
  firstCommitAt: at('06:00'),
  readyAt: at('11:00'),
  labels: [],
  ...more
})
const run = (start: string, end: string, conclusion: string | null = 'success'): Run => ({
  createdAt: at(start),
  startedAt: at(start),
  endedAt: at(end),
  conclusion
})
const none: Sources = { pulls: [], mainRuns: [], pullRuns: [], releases: [], defects: null, coverage: [] }

describe('Zeiträume und Verteilung', () => {
  it('beginnt Wochen montags und endet mit dem Zeitpunkt der Messung', () => {
    expect(weeksUntil(2, new Date('2026-12-20T10:00:00Z'))).toEqual([
      { from: '2026-12-07T00:00:00.000Z', to: '2026-12-14T00:00:00.000Z' },
      { from: '2026-12-14T00:00:00.000Z', to: '2026-12-20T10:00:00.000Z' }
    ])
  })

  it('nennt Median und 85. Perzentil, ohne Werte nichts', () => {
    expect(spread([])).toBeNull()
    expect(spread([5])).toEqual({ median: 5, p85: 5, count: 1 })
    expect(spread([4, 1, 3, 2])).toEqual({ median: 2.5, p85: 4, count: 4 })
    expect(spread([10, 9, 1])?.median).toBe(9)
  })
})

describe('Pull Requests', () => {
  it('liest Freigabe und Labels aus der Antwort, bei unvollständigem Verlauf ohne Stufen', () => {
    const node = {
      ...{ number: 1, createdAt: at('08:00'), mergedAt: at('12:00') },
      commits: { nodes: [{ commit: { authoredDate: at('06:00') } }] },
      timelineItems: {
        pageInfo: { hasNextPage: false },
        nodes: [
          { __typename: 'ReadyForReviewEvent', createdAt: at('09:00') },
          { __typename: 'LabeledEvent', createdAt: at('10:00'), label: { name: 'blocked' } },
          { __typename: 'UnlabeledEvent', createdAt: at('10:30'), label: { name: 'blocked' } },
          { __typename: 'ReadyForReviewEvent', createdAt: at('11:00') }
        ]
      }
    }
    expect(pullOf(node)).toEqual(
      pull({
        labels: [
          { at: at('10:00'), label: 'blocked', added: true },
          { at: at('10:30'), label: 'blocked', added: false }
        ]
      })
    )
    const long = { commits: { nodes: [] }, timelineItems: { pageInfo: { hasNextPage: true }, nodes: [] } }
    expect(pullOf({ ...node, ...long })).toEqual(pull({ firstCommitAt: null, readyAt: null, labels: null }))
  })

  it('misst ab dem ersten Commit, der Eröffnung und der Freigabe zum Review', () => {
    const metrics = metricsOf({ ...none, pulls: [pull(), pull({ mergedAt: '2026-12-15T00:00:00Z' })] }, day)
    expect(metrics.throughput).toBe(1)
    expect([metrics.cycleHours?.median, metrics.pullHours?.median, metrics.reviewHours?.median]).toEqual([6, 4, 1])
  })

  it('beginnt mit der Eröffnung, wenn der erste Commit nach einem Rebase jünger ist oder fehlt', () => {
    const pulls = [pull({ firstCommitAt: at('10:00') }), pull({ firstCommitAt: null, readyAt: null })]
    const metrics = metricsOf({ ...none, pulls }, day)
    expect(metrics.cycleHours).toEqual({ median: 4, p85: 4, count: 2 })
    expect(metrics.reviewHours?.count).toBe(1)
  })

  it('trennt aktive und wartende Stufen; blocked geht vor, Zeit ohne Stufe und nach dem Merge zählt nicht', () => {
    const labels = [
      { at: at('11:00'), label: 'stage:in-development', added: false },
      { at: at('09:00'), label: 'stage:in-development', added: true },
      { at: at('10:00'), label: 'blocked', added: true },
      { at: at('10:30'), label: 'blocked', added: false },
      { at: at('11:00'), label: 'stage:in-review', added: true },
      { at: at('13:00'), label: 'stage:in-review', added: false }
    ]
    expect(stageHours(pull({ labels }))).toEqual({ active: 1.5, waiting: 1.5 })
    expect(metricsOf({ ...none, pulls: [pull({ labels }), pull({ labels: null })] }, day).flow).toEqual({
      active: 1.5,
      waiting: 1.5,
      share: 0.5,
      count: 1
    })
  })
})

describe('Läufe', () => {
  const mainRuns = [
    run('12:00', '13:00'),
    run('01:00', '02:00'),
    run('03:00', '04:00', 'failure'),
    run('05:00', '06:00', 'timed_out'),
    run('07:00', '08:00', 'cancelled'),
    run('09:00', '10:00'),
    run('22:00', '23:00', 'failure')
  ]

  it('fasst rote Läufe bis zum nächsten grünen zusammen und lässt einen offenen Ausfall offen', () => {
    expect(outages(mainRuns)).toEqual([
      { from: at('04:00'), to: at('10:00') },
      { from: at('23:00'), to: null }
    ])
  })

  it('zählt abgebrochene Läufe nicht und misst Fehlerrate, Wiederherstellung und grüne Zeit', () => {
    const metrics = metricsOf({ ...none, mainRuns }, day)
    expect(metrics.changeFailures).toEqual({ failed: 3, total: 6, rate: 0.5 })
    expect(metrics.recoveryHours).toEqual({ median: 6, p85: 6, count: 1 })
    expect(metrics.greenShare).toBeCloseTo(1 - 7 / 22)
    expect(metrics.buildMinutes).toEqual({ median: 60, p85: 60, count: 3 })
  })

  it('hat ohne Läufe und vor dem ersten Lauf keine Werte statt null Prozent', () => {
    expect(metricsOf(none, day)).toMatchObject({ changeFailures: null, greenShare: null, recoveryHours: null })
    const before = { from: '2026-12-07T00:00:00Z', to: day.from }
    expect(metricsOf({ ...none, mainRuns }, before).greenShare).toBeNull()
  })
})

describe('Releases, Defekte und Coverage', () => {
  it('zählt im Zeitraum und nimmt die letzte Coverage', () => {
    const coverage = [
      { at: at('20:00'), statements: 0.8, branches: 0.7 },
      { at: at('10:00'), statements: 0.5, branches: 0.5 }
    ]
    const metrics = metricsOf({ ...none, releases: [at('01:00'), day.to], defects: [at('02:00')], coverage }, day)
    expect(metrics).toMatchObject({ deployments: 1, defects: 1, coverage: { statements: 0.8 } })
  })

  it('zählt ausgeführte Anweisungen und Zweige', () => {
    expect(coverageSummary({ a: { s: { 0: 1, 1: 0 }, b: { 0: [1, 0] } }, b: { s: { 0: 3, 1: 1 }, b: {} } })).toEqual({
      statements: 0.75,
      branches: 0.5
    })
    expect(coverageSummary({})).toEqual({ statements: null, branches: null })
  })

  it('behält das Anlagedatum über Umbenennungen', () => {
    const log = '@2026-12-01\n\nA\talt.md\nA\tb.md\n@2026-12-02\n\nR090\talt.md\tneu.md\nR100\tfremd.md\tc.md\n'
    expect([...createdDates(log)]).toEqual([
      ['b.md', '2026-12-01'],
      ['neu.md', '2026-12-01'],
      ['c.md', '2026-12-02']
    ])
  })
})

it('schreibt je Woche eine Spalte und nennt, was nicht gemessen wird', () => {
  const filled = metricsOf(
    { ...none, pulls: [pull()], mainRuns: [run('01:00', '02:00'), run('03:00', '04:00', 'failure')], defects: [] },
    day
  )
  const report: Report = {
    schemaVersion: 1,
    repo: 'o/r',
    generatedAt: at('12:34'),
    total: { ...day, metrics: filled },
    weeks: [{ ...day, metrics: metricsOf(none, day) }],
    notMeasured: NOT_MEASURED
  }
  const text = metricsMarkdown(report)
  expect(text).toContain('| Metrik | ab 14.12. | Gesamt |')
  expect(text).toContain('| Cycle Time (erster Commit bis Merge) | – | 6 / 6 h (1) |')
  expect(text).toMatch(/Change Failure Rate \(main rot\) \| – \| 50\s%\s\(1\/2\)/)
  expect(text).toContain('| Neue Defekte (Bug-Tickets) | – | 0 |')
  expect(text).toContain('**Uptime:** nicht gemessen')
})

it('der Workflow liest nur und holt den ganzen Git-Verlauf', () => {
  const file = new URL('../../../.github/workflows/metriken.yml', import.meta.url)
  const workflow: unknown = parse(readFileSync(file, 'utf8'))
  expect(workflow).toMatchObject({
    permissions: { contents: 'read', actions: 'read', 'pull-requests': 'read' },
    jobs: { metriken: { steps: [{ with: { 'fetch-depth': 0 } }, {}, {}, {}, {}] } }
  })
})
