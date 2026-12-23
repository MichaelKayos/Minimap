/**
 * Eingriffe im Laufmonitor (architecture/136): Das Journal zeigt je Prüfpunkt, wer eingriff, mit Ergebnis, Grund und
 * geänderten Feldern (Geheimes verborgen). Hielt ein ausgefallener Eingreifer den Lauf an, bieten die Steuerung
 * „Erneut prüfen“ und „<Eingreifer> überspringen“.
 */
import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import RunControls from '@src/renderer/src/components/workflows/monitor/RunControls.vue'
import { activity, runReport } from '@src/renderer/src/workflows/run-report'
import { workflowRuns } from '@src/shared/contract/workflow-runs'
import { de } from '@src/shared/i18n/de'
import { startWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowCheckpoint, WorkflowRun } from '@src/shared/workflows/journal'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

const shape = { x: 1, y: 0, width: 40, height: 40 }
const definition: WorkflowDefinition = {
  id: 'review',
  name: 'Review',
  version: 'published',
  lanes: [],
  nodes: [
    { ...shape, id: 's', kind: 'start' },
    { ...shape, id: 'ask', name: 'Fragen', kind: 'human', settings: { completion: 'confirmation' } },
    { ...shape, id: 'e', kind: 'end' }
  ],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'ask' },
    { id: 'two', sourceId: 'ask', targetId: 'e' }
  ]
}

function held(failure: 'timeout' | 'permission' = 'timeout'): WorkflowRun {
  const started = startWorkflow(definition, 'run')
  if ('reason' in started) throw new Error(started.reason)
  const point: WorkflowCheckpoint = {
    sequence: 1,
    issued: [],
    kind: 'intercepted',
    at: 10,
    state: { ...started.state, status: 'blocked', pending: [], tokens: [] },
    interventions: [
      { interceptor: 'kern', result: 'changed', changes: [{ field: 'inputs.ziel', before: 'a', after: 'b' }] },
      { interceptor: 'wache', result: 'failed', failure }
    ]
  }
  return { runId: 'run', definition, checkpoints: [point] }
}

it('das Journal nennt Eingreifer, Ergebnis, Grund und Felder mit alt und neu; Geheimes verborgen', () => {
  const run = held()
  const [point] = run.checkpoints
  if (!point) throw new Error('Prüfpunkt fehlt')
  expect(activity(run, point, de.workflows)).toBe(
    'Eingriff · kern geändert inputs.ziel: "a" → "b" · wache ausgefallen timeout'
  )
  const secret = {
    ...point,
    interventions: [
      {
        interceptor: 'kern',
        result: 'changed' as const,
        task: 'ask',
        changes: [{ field: 'prompt', hidden: true as const }]
      },
      { interceptor: 'wache', result: 'rejected' as const, task: 'ask', reason: 'gesperrt' }
    ]
  }
  expect(activity(run, secret, de.workflows)).toBe(
    'Eingriff · kern Fragen geändert prompt: verborgen · wache Fragen abgelehnt gesperrt'
  )
  expect(JSON.parse(runReport({ run, usage: [] }, de.workflows).json).steps[0].interventions).toHaveLength(2)
})

it('zeigt den Wartegrund und gibt nur den benannten Eingriff am aktuellen Prüfpunkt frei', async () => {
  const api = createFakeApi()
  const asked: unknown[] = []
  api.answer(workflowRuns.list, () => ({ items: [] }))
  api.answer(workflowRuns.control, (input) => (asked.push(input), { runId: 'run' }))
  const run = held('permission')
  const { wrapper } = mountWithApp(RunControls, { props: { run, point: run.checkpoints[0]! }, api, language: 'de' })
  expect(wrapper.text()).toContain('erst nach deiner Freigabe')
  const button = wrapper.get('[data-action="intercept"] button')
  expect(button.text()).toBe('wache für diesen Lauf freigeben')
  await button.trigger('click')
  await flushPromises()
  expect(asked).toEqual([{ runId: 'run', sequence: 1, kind: 'intercept', authorize: 'wache' }])
  wrapper.unmount()
})

it('ein ausgefallener Eingreifer: erneut prüfen oder ihn überspringen', async () => {
  const api = createFakeApi()
  const asked: unknown[] = []
  api.answer(workflowRuns.list, () => ({ items: [] }))
  api.answer(workflowRuns.control, (input) => (asked.push(input), { runId: 'run' }))
  const run = held()
  const [point] = run.checkpoints
  if (!point) throw new Error('Prüfpunkt fehlt')
  const { wrapper } = mountWithApp(RunControls, {
    props: { run, point },
    api,
    language: 'de'
  })
  const buttons = wrapper.findAll('[data-action="intercept"] button')
  expect(buttons.map((button) => button.text())).toEqual(['Erneut prüfen', 'wache überspringen'])
  await buttons[0]?.trigger('click')
  await flushPromises()
  await buttons[1]?.trigger('click')
  await flushPromises()
  expect(asked).toEqual([
    { runId: 'run', sequence: 1, kind: 'intercept' },
    { runId: 'run', sequence: 1, kind: 'intercept', skip: 'wache' }
  ])
  wrapper.unmount()
})

it('eine angehaltene Aufgabe: die Knöpfe des Eingriffs statt „Erneut versuchen“; andere offene Aufgaben bleiben bedienbar', () => {
  const started = startWorkflow(definition, 'run')
  if ('reason' in started) throw new Error(started.reason)
  const [first] = started.state.pending
  if (!first) throw new Error('Auftrag fehlt')
  const held = { ...first, status: 'failed' as const }
  const other = { ...first, invocationId: first.invocationId + 100, status: 'failed' as const }
  const point: WorkflowCheckpoint = {
    sequence: 1,
    issued: [],
    kind: 'blocked',
    at: 10,
    invocationId: first.invocationId,
    blockedBy: 'interceptor',
    state: { ...started.state, pending: [held, other] },
    interventions: [{ interceptor: 'wache', result: 'failed', failure: 'crash', task: 'ask' }]
  }
  const run: WorkflowRun = { runId: 'run', definition, checkpoints: [point] }
  const api = createFakeApi()
  api.answer(workflowRuns.list, () => ({ items: [] }))
  const { wrapper } = mountWithApp(RunControls, { props: { run, point }, api, language: 'de' })
  expect(wrapper.findAll('[data-action="intercept"] button').map((button) => button.text())).toEqual([
    'Erneut prüfen',
    'wache überspringen'
  ])
  expect(wrapper.findAll('button').filter((button) => button.text().endsWith('Erneut versuchen'))).toHaveLength(1)
  wrapper.unmount()
})
