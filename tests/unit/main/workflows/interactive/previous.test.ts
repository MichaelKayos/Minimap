import { it, expect, vi } from 'vitest'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { absolutePath } from '@src/shared/brands'
import { targets } from '@src/shared/provider-settings'
import { startWorkflow, advanceWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import type { WorkflowRun } from '@src/shared/workflows/journal'
import { createInteractiveExecutor, type PromptRequest } from '@src/main/workflows/interactive'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
const box = { x: 0, y: 0, width: 72, height: 56 }
const prompt = (id: string): WorkflowNode => ({
  ...box,
  id,
  kind: 'prompt',
  settings: { prompt: 'Bericht prüfen', completion: 'confirmation' }
})
function context(facts = false) {
  const next = {
    ...prompt('second'),
    settings: { prompt: 'Fortsetzen', completion: 'confirmation', session: 'previous', rights: 'full' }
  }
  const definition: WorkflowDefinition = {
    id: 'w',
    name: 'Review',
    version: '1',
    nodes: [{ ...box, id: 's', kind: 'start' }, prompt('first'), next, { ...box, id: 'e', kind: 'end' }],
    lanes: [],
    flows: [
      { id: 'a', sourceId: 's', targetId: 'first' },
      { id: 'b', sourceId: 'first', targetId: 'second' },
      { id: 'c', sourceId: 'second', targetId: 'e' }
    ]
  }
  const start = startWorkflow(definition, 'run')
  if ('reason' in start) throw Error(start.reason)
  const { invocationId, runId, revision, nodeId } = start.commands[0]!
  const own = { runId, revision, invocationId, nodeId, sessionId: 'abc' }
  const questionId = JSON.stringify(facts ? { facts: true, ...own, since: 1, due: 2 } : own)
  const address = { invocationId, runId, revision, questionId }
  const wait = advanceWorkflow(definition, start.state, { ...address, kind: 'ask' })
  if ('reason' in wait) throw Error(wait.reason)
  const resume = advanceWorkflow(definition, wait.state, { ...address, kind: 'answer', answer: 'ok' })
  if ('reason' in resume) throw Error(resume.reason)
  const resumed = resume.commands[0]!.invocationId
  const complete = advanceWorkflow(definition, resume.state, {
    runId,
    revision,
    kind: 'complete',
    invocationId: resumed
  })
  if ('reason' in complete) throw Error(complete.reason)
  const command = complete.commands[0]!
  const run: WorkflowRun = {
    definition,
    runId,
    checkpoints: [
      { sequence: 1, kind: 'start', state: start.state, at: 1, issued: [invocationId] },
      { sequence: 2, kind: 'ask', state: wait.state, at: 2, issued: [], questionId, invocationId },
      {
        sequence: 3,
        kind: 'answer',
        state: resume.state,
        at: 3,
        issued: [resumed],
        questionId,
        invocationId,
        ...(!facts && { decision: 'accept' as const })
      },
      {
        sequence: 4,
        kind: 'complete',
        state: complete.state,
        at: 4,
        issued: [command.invocationId],
        invocationId: resumed
      }
    ]
  }
  const send = vi.fn(async (_request: PromptRequest) => ({ sessionId: sid('abc') }))
  const executor = createInteractiveExecutor({
    send,
    text: catalogueTexts('de'),
    agentFor: () => targets.background
  })
  const input = {
    run,
    node: next,
    command,
    environment: absolutePath('/main'),
    page: fakePage(1),
    secrets: new Map<string, string>(),
    stillAllowed: async () => true
  }
  return { input, executor, send }
}
it.each(['/main', '/checkout'])(
  'bindet die zuvor bestätigte Session an Lauf und aktuellen Arbeitsordner %s',
  async (folder) => {
    const { input, executor, send } = context()
    const response = await executor.execute({ ...input, cwd: absolutePath(folder) })
    expect(response.value.kind).toBe('ask')
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        target: 'selected:abc',
        reuse: expect.objectContaining({ level: 'full', nodeId: 'second', runId: 'run' })
      })
    )
    expect(send.mock.calls[0]?.[0]?.cwd).toBe(folder === '/main' ? undefined : folder)
  }
)
it('nimmt auch die Session eines Schritts, den geprüfte Fakten beendeten (workflows/73)', async () => {
  const { input, executor, send } = context(true)
  expect((await executor.execute(input)).value.kind).toBe('ask')
  expect(send).toHaveBeenCalledWith(expect.objectContaining({ target: 'selected:abc' }))
})
it('verwendet keine verworfene oder fremde frühere Bestätigung', async () => {
  const { input, executor, send } = context()
  input.run.checkpoints[2]!.decision = 'reject'
  expect((await executor.execute(input)).value.kind).toBe('fail')
  input.run.checkpoints[2]!.decision = 'accept'
  input.run.checkpoints[2]!.questionId = 'fremd'
  expect((await executor.execute(input)).value.kind).toBe('fail')
  expect(send).not.toHaveBeenCalled()
})
it('übernimmt Vollzugriff für bestehende Sessions nicht von der Definition', async () => {
  const { input, executor, send } = context()
  input.run.definition.settings = { rights: 'full' }
  const node = { ...input.node, settings: { session: 'previous', prompt: 'Test', completion: 'confirmation' } }
  expect((await executor.execute({ ...input, node })).value.kind).toBe('reject')
  expect(send).not.toHaveBeenCalled()
})
