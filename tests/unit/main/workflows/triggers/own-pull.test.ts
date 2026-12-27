/** Der eigene Pull Request eines Autopiloten startet ihn nicht noch einmal (workflows/77), erkannt am Branch. */
import * as v from 'valibot'
import { expect, it } from 'vitest'
import { opensPull } from '@src/main/workflows/triggers/own-pull'
import type { WorkflowRun } from '@src/shared/workflows/journal'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { startWorkflow } from '@src/shared/workflows/engine'
import { pullOriginSchema } from '@src/shared/workflows/pull-origin'

const box = { x: 0, y: 0, width: 40, height: 40 }
function definition(branch: string, id = 'retro'): WorkflowDefinition {
  const completion = { kind: 'facts', minutes: 5, conditions: [{ kind: 'opened', branch }] }
  return {
    id,
    name: 'Retro',
    version: 'v1',
    settings: { startFields: [{ name: 'pr', type: 'string', default: '7' }] },
    nodes: [
      { ...box, id: 'start', kind: 'start' },
      { ...box, id: 'job', kind: 'prompt', settings: { prompt: 'x', completion } },
      { ...box, id: 'end', kind: 'end' }
    ],
    lanes: [],
    flows: [
      { id: 'one', sourceId: 'start', targetId: 'job' },
      { id: 'two', sourceId: 'job', targetId: 'end' }
    ]
  }
}
const from = (branch: string) => v.parse(pullOriginSchema, { number: '9', branch, mergedInto: 'main' })

function runOf(doc: WorkflowDefinition): WorkflowRun {
  const start = startWorkflow(doc, 'r', { 'start.pr': '7' })
  if ('reason' in start) throw new Error(start.reason)
  return {
    definition: doc,
    runId: 'r',
    checkpoints: [{ sequence: 1, at: 0, kind: 'start', issued: [], state: start.state }]
  }
}

it.each([
  ['retro/pr-{{start.pr}}', 'retro/pr-7', true],
  ['retro/pr-{{start.pr}}', 'retro/pr-', false],
  ['retro/pr-{{start.pr}}', 'feature/retro/pr-7', false],
  ['{{start.pr}}/retro/{{start.pr}}-x', '7/retro/7-x', true],
  ['{{start.pr}}/retro/{{start.pr}}-x', '7/feature/7-x', false],
  ['retro/fest', 'retro/fest', true],
  // Ohne festen Text passte jeder Branch.
  ['{{start.pr}}', 'feature/7', false]
])('%s und %s: %s', (template, branch, expected) => {
  expect(opensPull(definition(template), [], from(branch))).toBe(expected)
})

it('erkennt einen Branch aus einem früheren Lauf, auch wenn die Vorlage inzwischen anders heißt', () => {
  const now = definition('rueckblick/{{start.pr}}')
  const before = runOf(definition('retro/pr-{{start.pr}}'))
  expect(opensPull(now, [before], from('retro/pr-7'))).toBe(true)
  expect(opensPull(now, [before], from('retro/pr-8'))).toBe(false)
  expect(opensPull(now, [runOf(definition('retro/pr-{{start.pr}}', 'andere'))], from('retro/pr-7'))).toBe(false)
})
