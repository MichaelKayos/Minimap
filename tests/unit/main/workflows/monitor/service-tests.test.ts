import { freeTickets } from '@tests/fakes/ticket-claims'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createAppData } from '@src/main/adapters/app-data'
import { createInterceptors, createRunMonitor, localInterceptor } from '@src/main/workflows'
import { baseline } from '@src/main/workflows/triggers/events'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { recordingEvents } from '@tests/fakes/event-sink'
import { emptyListing } from '@tests/fakes/workflow-library'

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
function harness(interceptors = createInterceptors()) {
  const called = vi.fn()
  const events = recordingEvents()
  const monitor = createRunMonitor({
    claimTicket: freeTickets,
    events,
    interceptors,
    data: jsonWorkflows(createAppData((name) => join(directory, name))),
    environment: absolutePath('/projekt'),
    library: {
      list: emptyListing,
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
  return { monitor, called, events }
}
it('startet erst nach Bestätigung mit eingeschränkten Rechten und weder Vor- noch Folgeaufgaben', async () => {
  const { monitor, called, events } = harness()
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
  expect(await monitor.control({ kind: 'restart', runId: started.runId, sequence: 2 })).toHaveProperty('reason')
  expect(await monitor.control({ kind: 'fork', runId: started.runId, sequence: 1 })).toHaveProperty('reason')
  // Ein Einzeltest meldet nichts, weder Lauf noch Aufgabe (architecture/128).
  expect(events.names()).toEqual([])
})

it('ein Testlauf einer Aufgabe fragt keine Eingreifer, weder vor dem Lauf noch vor der Aufgabe (architecture/136)', async () => {
  const interceptors = createInterceptors()
  const asked = vi.fn(() => ({ reject: 'nein' }))
  for (const level of ['run', 'task'] as const)
    interceptors.add(localInterceptor({ id: `wache-${level}`, level, reasons: ['nein'] }, asked), 0)
  const { monitor, called } = harness(interceptors)
  const ready = await monitor.preview({ id: 'project', version: '1', file: 'plan' })
  if ('reason' in ready) throw Error(ready.reason)
  const plan = ready.plan
  const keys = plan.permissions.filter((p) => p.nodeIds.includes('b')).map((p) => p.key)
  const started = await monitor.testService({
    nodeId: 'b',
    confirmed: true,
    run: { plan, keys, values: { 'start.branch': 'main' } }
  })
  if ('reason' in started) throw Error(started.reason)
  const current = () => {
    const list = monitor.list()
    if ('reason' in list) throw Error(list.reason)
    return list.items[0]!.run
  }
  await vi.waitFor(() => expect(current().checkpoints.at(-1)?.state.status).toBe('completed'))
  const run = current()
  expect(called).toHaveBeenCalledOnce()
  expect(asked).not.toHaveBeenCalled()
  expect(run.checkpoints.some((point) => point.kind === 'intercepted' || point.interventions)).toBe(false)
})
