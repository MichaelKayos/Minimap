// Flusskennzahlen aus dem Laufjournal (workflows/68).
import { expect, it } from 'vitest'
import type { MonitoredRun } from '@src/shared/contract/workflow-runs'
import { advanceWorkflow, startWorkflow, type EngineEvent, type EngineState } from '@src/shared/workflows/engine'
import type { WorkflowCheckpoint } from '@src/shared/workflows/journal'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { median, metricsExport, runMetrics } from '@src/renderer/src/workflows/run-metrics'

const box = { x: 0, y: 0, width: 20, height: 20 }
const definition: WorkflowDefinition = {
  id: 'geheimer-ablauf',
  name: 'Geheimer Name',
  version: '1',
  lanes: [],
  nodes: [
    { ...box, id: 's', kind: 'start' },
    {
      ...box,
      id: 'gate-a',
      name: 'Prüfen/pfad.md',
      kind: 'human',
      settings: { completion: 'confirmation', prompt: 'Geheimer Prompt' }
    },
    { ...box, id: 'e', kind: 'end' }
  ],
  flows: [
    { id: 'f1', sourceId: 's', targetId: 'gate-a' },
    { id: 'f2', sourceId: 'gate-a', targetId: 'e' }
  ]
}

type Step = { after: number; kind: 'ask' | 'answer' | 'fail' | 'retry' | 'complete' }
/** Ein echter Lauf der Engine: Jeder Schritt gilt dem offenen Auftrag, `after` Millisekunden nach dem vorigen. */
function run(steps: Step[], cost?: number): MonitoredRun {
  const begun = startWorkflow(definition, 'run', { 'start.wert': 'Geheimer Wert' })
  if ('reason' in begun) throw new Error(begun.reason)
  let state: EngineState = begun.state
  let at = 1000
  const issued = begun.commands.map((command) => command.invocationId)
  const checkpoints: WorkflowCheckpoint[] = [{ sequence: 1, at, kind: 'start', issued, state }]
  for (const { after, kind } of steps) {
    const pending = state.pending[0]!
    const { runId, revision, invocationId } = pending
    const extra = { questionId: 'q', answer: 'a', safeToRepeat: true as const }
    const next = advanceWorkflow(definition, state, { runId, revision, invocationId, kind, ...extra } as EngineEvent)
    if ('reason' in next) throw new Error(`${kind}: ${next.reason}`)
    state = next.state
    at += after
    const orders = next.commands.map((command) => command.invocationId)
    checkpoints.push({ sequence: checkpoints.length + 1, at, kind, invocationId, issued: orders, state })
  }
  const usage = cost === undefined ? [] : [{ nodeId: 'gate-a', invocationId: 1, measured: { cost } }]
  return { run: { runId: 'run', definition, checkpoints }, usage }
}
/** 100 ms Arbeit, `wait` Warten, 50 ms Arbeit. */
const simple = (wait: number, cost?: number) =>
  run(
    [
      { after: 100, kind: 'ask' },
      { after: wait, kind: 'answer' },
      { after: 50, kind: 'complete' }
    ],
    cost
  )
const repeated = run([
  { after: 10, kind: 'fail' },
  { after: 20, kind: 'retry' },
  { after: 30, kind: 'complete' }
])

it('trennt Arbeit von Warten, zählt Wiederholungen und nennt die Zahl der Läufe', () => {
  const items = [simple(1000, 1), simple(2000, 2), simple(3000, 3), simple(9000, 5), simple(4000, 4)]
  const [workflow] = runMetrics([...items, repeated])
  expect(workflow).toMatchObject({ id: 'geheimer-ablauf', runs: 6 })
  expect(workflow?.steps).toHaveLength(1)
  expect(workflow?.steps[0]).toMatchObject({ runs: 6, figures: { work: 150, wait: 2500, cost: 3 } })
  expect(workflow?.steps[0]?.figures?.repeated).toBeCloseTo(1 / 6)
})

it('nennt unter fünf Läufen keinen Median, auch nicht für Kosten', () => {
  const four = [1, 2, 3, 4].map((wait) => simple(wait, 1))
  expect(runMetrics(four)[0]?.steps[0]).toMatchObject({ runs: 4, figures: undefined })
  expect(runMetrics([...four, simple(5)])[0]?.steps[0]?.figures).toMatchObject({ wait: 3, cost: undefined })
})

it('zählt keine Einzeltests und nicht die Zeit, in der die App zu war', () => {
  const test = { ...simple(1), run: { ...simple(1).run, testNodeId: 'gate-a' } }
  expect(runMetrics([test])).toEqual([])
  const items = [1, 2, 3, 4, 5].map(() => simple(1))
  for (const { run: one } of items) one.checkpoints[1] = { ...one.checkpoints[1]!, kind: 'recover' }
  expect(runMetrics(items)[0]?.steps[0]?.figures?.work).toBe(50)
})

it('exportiert weder Prompts noch Werte, Namen, Kennungen oder Pfade', () => {
  const text = metricsExport(runMetrics([1, 2, 3, 4, 5].map((wait) => simple(wait, 1))))
  for (const secret of ['Geheim', 'geheim', 'pfad', 'Prüfen', 'gate-a', '"run"']) expect(text).not.toContain(secret)
  expect(JSON.parse(text)).toEqual({
    workflows: [
      {
        workflow: 1,
        runs: 5,
        steps: [
          { step: 1, kind: 'human', runs: 5, medianWorkMs: 150, medianWaitMs: 3, repeatedShare: 0, medianCost: 1 }
        ]
      }
    ]
  })
})

it('bildet den Median auch über eine gerade Anzahl', () => {
  expect([median([]), median([3]), median([4, 1, 3, 2])]).toEqual([undefined, 3, 2.5])
})
