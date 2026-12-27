/** Die Session eines Schritts im Verlauf, auch während Minimap seine Bedingungen prüft (workflows/73). */
import { expect, it } from 'vitest'
import { evidenceAt } from '@src/renderer/src/workflows/run-evidence'
import { startWorkflow, advanceWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowRun } from '@src/shared/workflows/journal'
import { workflow } from '@tests/support/autopilot-world'
import { session } from '../../../builders'

it.each([false, true])('nennt die Session der offenen Frage, geprüft: %s', (facts) => {
  const definition = {
    ...workflow('Pflege', {}, { kind: 'prompt', settings: { prompt: 'Prüfe', completion: 'confirmation' } }),
    version: '1'
  }
  const start = startWorkflow(definition, 'run')
  if ('reason' in start) throw new Error(start.reason)
  const { invocationId, revision, nodeId } = start.commands[0] ?? { invocationId: 0, revision: 0, nodeId: '' }
  const own = { runId: 'run', revision, invocationId, nodeId, sessionId: 'abc' }
  const questionId = JSON.stringify(facts ? { facts: true, ...own, since: 1, due: 2 } : own)
  const ask = advanceWorkflow(definition, start.state, {
    kind: 'ask',
    runId: 'run',
    revision,
    invocationId,
    questionId
  })
  if ('reason' in ask) throw new Error(ask.reason)
  const point = { sequence: 2, kind: 'ask' as const, state: ask.state, at: 2, issued: [], questionId, invocationId }
  const run: WorkflowRun = {
    definition,
    runId: 'run',
    checkpoints: [{ sequence: 1, kind: 'start', state: start.state, at: 1, issued: [invocationId] }, point]
  }
  expect(evidenceAt(run, point, [session({ id: 'abc' })])).toMatchObject([
    { nodeId: 'step', id: 'abc', confirmed: true }
  ])
})
