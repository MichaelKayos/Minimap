import { it, describe, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { startWorkflow } from '@src/shared/workflows/engine'
import { externalRequest } from '@src/shared/workflows/external'
import type { WorkflowNode, WorkflowDefinition } from '@src/shared/workflows/model'
import { createExternalExecutor, type WorkflowExecution } from '@src/main/workflows'
import { buildPlan } from '@src/main/workflows/policy/plan'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeWorkflowHttp } from '@tests/fakes/workflow-http'

const box = { x: 0, y: 0, width: 40, height: 40 }
const target = 'https://service.example/hooks/review'
const action = { kind: 'http', mode: 'request', target, method: 'POST', body: '{"review":true}', timeoutMs: 100 }
const pull = {
  kind: 'http',
  mode: 'pull',
  target: 'https://api.github.com/repos/example/project/pulls',
  head: 'feature/report',
  base: 'main',
  title: 'Review',
  body: 'Beschreibung',
  timeoutMs: 100
}
const root = absolutePath('/projekt')
function execution(raw: Record<string, unknown> = action, refs: string[] = []): WorkflowExecution {
  const settings = { rights: 'full', action: raw, completion: 'result', secretRefs: refs }
  const node: WorkflowNode = { ...box, id: 'send', kind: 'service', settings }
  const definition: WorkflowDefinition = {
    id: 'wf',
    name: 'Review',
    version: 'v1',
    nodes: [{ ...box, id: 's', kind: 'start' }, node, { ...box, id: 'e', kind: 'end' }],
    lanes: [],
    flows: [
      { id: 'one', sourceId: 's', targetId: 'send' },
      { id: 'two', sourceId: 'send', targetId: 'e' }
    ]
  }
  const start = startWorkflow(definition, 'run')
  if ('reason' in start || !start.commands[0]) throw new Error('Testlauf fehlt')
  const command = start.commands[0]
  return {
    environment: root,
    node,
    command,
    secrets: new Map(refs.map((ref) => [ref, 'NICHT-AUSGEBEN'])),
    stillAllowed: async () => true,
    run: {
      definition,
      runId: 'run',
      checkpoints: [{ sequence: 1, at: 0, kind: 'start', issued: [command.invocationId], state: start.state }]
    }
  }
}
function setup(status = 200) {
  const { port, requests } = fakeWorkflowHttp(status)
  const executor = createExternalExecutor(port, memoryFiles({}).hash.sha256OfText)
  async function answer(input: WorkflowExecution, answer = 'confirm') {
    const first = await executor.execute(input)
    if (first.value.kind !== 'ask') throw new Error('Frage fehlt')
    expect(requests).toEqual([])
    expect(JSON.stringify(first)).not.toContain('NICHT-AUSGEBEN')
    return {
      ...input,
      command: { ...input.command, kind: 'resume' as const, answer },
      questionId: first.value.questionId
    }
  }
  return { executor, requests, answer, port }
}

describe('Ausgehende Dienste', () => {
  it('bereitet die Nutzdaten vor und sendet nur nach erneuter Prüfung und passender Zustimmung', async () => {
    const { executor, requests, answer } = setup()
    const input = execution()
    expect(externalRequest(input.node)).toMatchObject({ method: 'POST', target, body: action.body })
    const accepted = await answer(input)
    expect((await executor.execute({ ...accepted, stillAllowed: async () => false })).value.kind).toBe('reject')
    expect((await executor.execute({ ...accepted, questionId: 'fremd' })).value.kind).toBe('reject')
    expect(requests).toHaveLength(0)
    expect((await executor.execute(accepted)).value.kind).toBe('complete')
    expect(requests).toEqual([{ method: 'POST', target, body: action.body, authenticated: false }])
  })
  it('erlaubt ein benanntes Geheimnis nur am geprüften Pull-Request-Ziel, ohne es auszugeben', async () => {
    const { executor, requests, answer } = setup(201)
    const result = await executor.execute(await answer(execution(pull, ['github'])))
    expect(result.value.kind).toBe('complete')
    expect(requests[0]).toMatchObject({ method: 'POST', target: pull.target, authenticated: true })
    expect(requests[0]?.body).toContain('"draft":true')
    expect(JSON.stringify([result, requests])).not.toContain('NICHT-AUSGEBEN')
    expect(executor.available(execution(action, ['github']).node)).toBe(false)
    expect(
      executor.available(
        execution({ ...pull, target: 'https://other.example/repos/example/project/pulls' }, ['github']).node
      )
    ).toBe(false)
  })
  it.each([
    'http://service.example/a',
    'https://user:pass@service.example/',
    'https://service.example/a?token=x',
    'https://localhost/a',
    'https://127.0.0.1/a',
    'https://[::1]/a',
    'https://service.example/../secret'
  ])('verweigert das Ziel %s', (url) => {
    expect(externalRequest(execution({ ...action, target: url }).node)).toBeUndefined()
  })
  it('verweigert Zugangsdaten in Nutzdaten und unzulässige Verbindungen', async () => {
    const { executor, requests } = setup()
    expect(executor.available(execution({ ...action, body: '{"password":"x"}' }).node)).toBe(false)
    const input = execution({ ...pull, body: 'NICHT-AUSGEBEN' }, ['github'])
    expect((await executor.execute(input)).value.kind).toBe('reject')
    expect(
      buildPlan(root, input.run.definition, 'test', () => ({ connected: false, allowed: true, level: 'full' }))
    ).toEqual({ reason: 'denied' })
    expect(requests).toHaveLength(0)
  })
  it('trennt eine Kompensation von der ersten Veröffentlichung und bricht bei Ablehnung ab', async () => {
    const { executor, requests, answer } = setup()
    const input = execution({ ...action, compensates: 'prior' })
    expect((await executor.execute(input)).value.kind).toBe('reject')
    input.run.definition.nodes.push({ ...input.node, id: 'prior', settings: { ...input.node.settings, action } })
    input.run.checkpoints[0]?.state.completed.push('prior')
    const plan = buildPlan(root, input.run.definition, 'file', () => ({
      allowed: true,
      connected: true,
      level: 'full'
    }))
    if ('reason' in plan) throw new Error(plan.reason)
    expect(plan.plan.permissions.filter((p) => p.right === 'http')).toHaveLength(2)
    expect(plan.plan.permissions.filter((p) => p.right === 'connection')).toEqual([
      expect.objectContaining({ target: 'POST ' + target, selected: false })
    ])
    expect((await executor.execute(await answer(input, 'reject'))).value.kind).toBe('reject')
    expect(requests).toHaveLength(0)
  })
  it('wertet Zeitüberschreitung und Weiterleitung als unklar und wiederholt den Auftrag nicht', async () => {
    const { executor, requests, answer, port } = setup(307)
    const input = await answer(execution())
    expect((await executor.execute(input)).value.kind).toBe('unknown')
    expect(requests).toHaveLength(1)
    vi.useFakeTimers()
    try {
      port.send = vi.fn(() => new Promise<never>(() => {}))
      const result = executor.execute(input)
      await vi.advanceTimersByTimeAsync(120)
      expect((await result).value.kind).toBe('unknown')
      expect(port.send).toHaveBeenCalledOnce()
    } finally {
      vi.useRealTimers()
    }
  })
})
