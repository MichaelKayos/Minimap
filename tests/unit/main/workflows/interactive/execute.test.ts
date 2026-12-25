import { describe, it, expect, vi } from 'vitest'
import { createInteractiveExecutor } from '@src/main/workflows/interactive'
import type { WorkflowExecution } from '@src/main/workflows/executor'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { absolutePath } from '@src/shared/brands'
import { targets } from '@src/shared/provider-settings'
import { startWorkflow, advanceWorkflow } from '@src/shared/workflows/engine'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'

const box = { x: 0, y: 0, width: 40, height: 40 }
const env = absolutePath('/a')
function setup(kind: 'prompt' | 'human', settings: Record<string, unknown> = {}) {
  const node: WorkflowNode = {
    id: 'task',
    kind,
    ...box,
    settings: { prompt: 'Prüfe {{start.feature}}', completion: 'confirmation', ...settings }
  }
  const doc: WorkflowDefinition = {
    id: 'w',
    version: '1',
    name: 'Plan',
    nodes: [{ ...box, id: 'start', kind: 'start' }, node, { ...box, id: 'end', kind: 'end' }],
    lanes: [],
    flows: [
      { id: 'a', sourceId: 'start', targetId: 'task' },
      { id: 'b', sourceId: 'task', targetId: 'end' }
    ],
    settings: { startFields: [{ name: 'feature', type: 'string' }] }
  }
  const start = startWorkflow(doc, 'run', { 'start.feature': 'Feature' })
  if ('reason' in start) throw Error(start.reason)
  const state = start.state
  const command = start.commands[0]!
  const input: WorkflowExecution = {
    node,
    environment: env,
    run: {
      runId: 'run',
      definition: doc,
      checkpoints: [{ sequence: 1, kind: 'start', at: 1, state: start.state, issued: [command.invocationId] }]
    },
    command,
    secrets: new Map(),
    stillAllowed: async () => true,
    page: fakePage(1)
  }
  const send = vi.fn(async () => ({ sessionId: sid('abc') }))
  const executor = createInteractiveExecutor({
    send,
    text: catalogueTexts('de'),
    agentFor: () => targets.background
  })
  const execute = () => executor.execute(input)
  async function answer(questionId: string, answer: string) {
    const event = { runId: 'run', revision: 0, invocationId: command.invocationId, questionId }
    const wait = advanceWorkflow(doc, state, { ...event, kind: 'ask' })
    if ('reason' in wait) throw Error(wait.reason)
    const resume = advanceWorkflow(doc, wait.state, { ...event, kind: 'answer', answer })
    if ('reason' in resume) throw Error(resume.reason)
    const run = {
      ...input.run,
      checkpoints: [
        ...input.run.checkpoints,
        {
          sequence: 2,
          kind: 'ask' as const,
          at: 2,
          state: wait.state,
          issued: [],
          questionId,
          invocationId: command.invocationId
        },
        {
          sequence: 3,
          kind: 'answer' as const,
          at: 3,
          state: resume.state,
          issued: [resume.commands[0]!.invocationId],
          questionId,
          invocationId: command.invocationId
        }
      ]
    }
    return (await executor.execute({ ...input, run, command: resume.commands[0]!, questionId })).value
  }
  return { execute, send, answer, input }
}
it('nennt einen Schritt, den der Nutzer nach einem Halt am Limit wiederholt (mehrere-konten/08)', async () => {
  const { execute, send, input } = setup('prompt')
  await execute()
  expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ pastLimit: false }))
  const first = input.run.checkpoints[0]!
  input.run.checkpoints.push(
    { ...first, sequence: 2, kind: 'blocked', blockedBy: 'rate-limited' },
    { ...first, sequence: 3, kind: 'retry' }
  )
  await execute()
  expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ pastLimit: true }))
  input.run.checkpoints.push({ ...first, sequence: 4, kind: 'blocked', blockedBy: 'signed-out' })
  await execute()
  expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ pastLimit: false }))
})

it('lässt den Schritt mit Grund scheitern, wenn Minimap die Eingabe der Session nicht erkennt (REL-36, REL-39)', async () => {
  const { execute, send } = setup('prompt')
  send.mockResolvedValueOnce({ reason: 'unsupported-session' } as never)
  expect((await execute()).value).toEqual({ kind: 'fail', blockedBy: 'unsupported-session' })
})

describe('Interaktive Workflow-Aufträge', () => {
  it('stellt die aufgelöste Anweisung einmal zu und verlangt eine korrelierte ausdrückliche Bestätigung', async () => {
    const { send, execute, answer } = setup('prompt')
    const { value } = await execute()
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'Prüfe Feature', target: 'new' }))
    if (value.kind !== 'ask') throw Error(value.kind)
    const message = { questionId: value.questionId, choice: 'accept', evidence: 'Prüfung abgeschlossen', values: {} }
    expect(await answer(value.questionId, JSON.stringify(message))).toEqual({ kind: 'complete', outputs: {} })
    expect(send).toHaveBeenCalledTimes(1)
  })
  it('lässt bei einer fremden Antwort und fehlendem Beleg die Aufgabe offen', async () => {
    const { send, execute, answer } = setup('human')
    const { value } = await execute()
    if (value.kind !== 'ask') throw Error(value.kind)
    const message = { questionId: value.questionId, choice: 'accept', values: {} }
    for (const payload of [
      { ...message, evidence: '' },
      { ...message, evidence: 'x', questionId: 'fremd' }
    ]) {
      expect(await answer(value.questionId, JSON.stringify(payload))).toEqual(value)
    }
    expect(send).not.toHaveBeenCalled()
  })
  it('übernimmt nur deklarierte Ergebnisse in passendem Typ und akzeptiert keine freie Umleitung', async () => {
    const { execute, answer } = setup('human', { outputs: [{ name: 'count', type: 'number', required: true }] })
    const { value } = await execute()
    if (value.kind !== 'ask') throw Error(value.kind)
    const message = { questionId: value.questionId, choice: 'accept', evidence: 'Protokoll geprüft' }
    const submit = (values: Record<string, unknown>, choice = 'accept') =>
      answer(value.questionId, JSON.stringify({ ...message, choice, values }))
    expect(await submit({})).toEqual(value)
    expect(await submit({ count: 'x' })).toEqual(value)
    expect(await submit({ count: 0, extra: true })).toEqual(value)
    expect(await submit({}, 'revise')).toEqual(value)
    expect(await submit({}, 'reject')).toEqual({ kind: 'reject' })
    expect(await submit({ count: 0 })).toEqual({ kind: 'complete', outputs: { count: 0 } })
  })
  it('verweigert die vorherige Session ohne passenden Verlauf', async () => {
    const { execute, send } = setup('prompt', { session: 'previous', rights: 'full' })
    expect((await execute()).value.kind).toBe('fail')
    expect(send).not.toHaveBeenCalled()
  })
  it('bittet nur einen Auftrag mit Ausgaben um einen Block mit seinen Werten', async () => {
    const { send, execute } = setup('prompt', { outputs: [{ name: 'count', type: 'number', required: true }] })
    await execute()
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt: expect.stringMatching(/^Prüfe Feature\n\n[^]*```minimap-values[^]*- count \(number\)$/u)
      })
    )
  })
})
