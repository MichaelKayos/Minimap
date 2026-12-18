import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createAppData } from '@src/main/adapters/app-data'
import { createRunMonitor } from '@src/main/workflows'
import { baseline } from '@src/main/workflows/triggers/events'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition } from '@src/shared/workflows/model'

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'workflow-task-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))
const shape = { x: 0, y: 0, width: 168, height: 86 }
const service = (id: string) => ({
  ...shape,
  id,
  kind: 'service' as const,
  settings: {
    action: { kind: 'command', target: 'build ' + id },
    completion: 'result',
    rights: 'full',
    inputs: [{ name: 'branch', type: 'string', required: true, binding: 'start.branch' }]
  }
})
const definition: WorkflowDefinition = {
  id: 'project',
  name: 'Test',
  version: '1',
  settings: { startFields: [{ name: 'branch', type: 'string' }] },
  lanes: [],
  nodes: [
    { ...shape, kind: 'start', id: 's' },
    service('a'),
    service('b'),
    service('c'),
    { ...shape, kind: 'end', id: 'e' }
  ],
  flows: ['s', 'a', 'b', 'c'].map((sourceId, i) => ({ sourceId, id: 'link' + i, targetId: ['a', 'b', 'c', 'e'][i]! }))
}
function harness() {
  const called = vi.fn()
  const monitor = createRunMonitor({
    data: createAppData((name) => join(directory, name)),
    environment: absolutePath('/projekt'),
    library: {
      version: async () => ({ definition, file: 'plan', revision: 'x', metadata: { targetNamespace: 'test' } })
    },
    authority: () => ({ allowed: true, level: 'full', connected: true }),
    changed: vi.fn(),
    executors: [
      {
        available: () => true,
        execute: async (input) => {
          called(input.node.id, input.run.checkpoints[0]?.state.values)
          return { value: { kind: 'complete', outputs: { result: 'ok' } } }
        }
      }
    ]
  })
  return { monitor, called }
}
it('startet erst nach Bestätigung mit eingeschränkten Rechten und weder Vor- noch Folgeaufgaben', async () => {
  const { monitor, called } = harness()
  const ready = await monitor.preview({ id: 'project', version: '1', file: 'plan' })
  if ('reason' in ready) throw Error(ready.reason)
  const plan = ready.plan
  const keys = plan.permissions.filter((p) => p.nodeIds.includes('b')).map((p) => p.key)
  const input = { nodeId: 'b', confirmed: true as const, run: { plan, keys, values: { 'start.branch': 'main' } } }
  expect(await monitor.testService({ ...input, run: { ...input.run, keys: [] } })).toEqual({ reason: 'denied' })
  expect(await monitor.testService({ ...input, run: { ...input.run, values: {} } })).toEqual({ reason: 'inputs' })
  expect(called).not.toHaveBeenCalled()
  const started = await monitor.testService(input)
  if ('reason' in started) throw Error(started.reason)
  await vi.waitFor(() => {
    const list = monitor.list()
    if ('reason' in list) throw Error(list.reason)
    const run = list.items[0]!.run
    expect(run.testNodeId).toBe('b')
    expect(run.definition.nodes).toHaveLength(5)
    expect(run.approved?.permissions.map((p) => p.nodeIds)).toEqual([['b']])
    const point = run.checkpoints.at(-1)!
    expect(point.state.status).toBe('completed')
    expect(point.state.values['b.result']).toBe('ok')
  })
  const list = monitor.list()
  if ('reason' in list) throw Error(list.reason)
  const completed = list.items.map((item) => item.run)
  const result = await baseline(
    { kind: 'completion', workflowId: 'project' },
    { now: Date.now, read: async () => undefined },
    completed
  )
  expect(result?.completed).toEqual([])
  expect(called.mock.calls).toEqual([['b', { 'start.branch': 'main' }]])
  expect(monitor.control({ kind: 'restart', runId: started.runId, sequence: 2 })).toHaveProperty('reason')
  expect(monitor.control({ kind: 'fork', runId: started.runId, sequence: 1 })).toHaveProperty('reason')
})
