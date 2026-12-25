import { freeTickets } from '@tests/fakes/ticket-claims'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAppData } from '@src/main/adapters/app-data'
import { createRunMonitor, type WorkflowExecutor } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { expectEvent, recordingEvents } from '@tests/fakes/event-sink'
import { emptyListing } from '@tests/fakes/workflow-library'

const box = { x: 1, y: 1, width: 20, height: 30 }
const version = { id: 'def', version: '1' }
const definition: WorkflowDefinition = {
  ...version,
  name: 'Test',
  nodes: [
    { ...box, id: 's', kind: 'start' },
    { ...box, id: 'a', kind: 'human', settings: { completion: 'confirmation' } },
    {
      ...box,
      id: 'b',
      kind: 'service',
      settings: { action: { kind: 'command', target: 'build' }, completion: 'result' }
    },
    { ...box, id: 'end', kind: 'end' }
  ],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'a' },
    { id: 'two', sourceId: 'a', targetId: 'b' },
    { id: 'three', sourceId: 'b', targetId: 'end' }
  ],
  lanes: []
}
let folder = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'monitor-events-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))
function value<T extends object>(result: T): Exclude<T, { reason: string }>
function value(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}

it('ein Lauf über Warten bis zum Ende meldet Aufgaben und Übergänge in der Folge seiner Prüfpunkte', async () => {
  const events = recordingEvents()
  const executor: WorkflowExecutor = {
    available: () => true,
    async execute(input) {
      expect(events.names().at(-1)).toBe(
        input.command.kind === 'execute' ? 'workflow.task-started' : 'workflow.run-resumed'
      )
      if (input.node.id === 'a' && input.command.kind === 'execute') return { value: { kind: 'ask', questionId: 'q' } }
      return { value: { kind: 'complete' } }
    }
  }
  const monitor = createRunMonitor({
    claimTicket: freeTickets,
    data: jsonWorkflows(createAppData((name) => join(folder, name))),
    environment: absolutePath('/a'),
    library: {
      list: emptyListing,
      version: async () => ({ file: 'snapshot', definition, revision: 'one', metadata: { targetNamespace: 'test' } })
    },
    authority: () => ({ allowed: true, level: 'full', connected: true }),
    executors: [executor],
    changed: vi.fn(),
    events
  })
  const state = () => value(monitor.list()).items[0]?.run.checkpoints.at(-1)?.state
  const { plan } = value(await monitor.preview(version))
  const { runId } = value(await monitor.start({ plan, keys: plan.permissions.map((p) => p.key), values: {} }))
  await vi.waitFor(() => expect(state()?.status).toBe('waiting'))
  const invocationId = state()?.pending[0]?.invocationId ?? 0
  value(await monitor.control({ kind: 'answer', runId, sequence: 2, invocationId, questionId: 'q', answer: 'yes' }))
  await vi.waitFor(() => expect(state()?.status).toBe('completed'))
  expect(events.names()).toEqual([
    'workflow.run-started',
    'workflow.task-started',
    'workflow.run-waiting',
    'workflow.run-resumed',
    'workflow.task-ended',
    'workflow.task-started',
    'workflow.task-ended',
    'workflow.run-ended'
  ])
  expectEvent(events, 'workflow.task-started', { environment: '/a', run: runId, task: 'a', kind: 'human' })
  expectEvent(events, 'workflow.task-started', { environment: '/a', run: runId, task: 'b', kind: 'service' })
  expectEvent(events, 'workflow.run-waiting', { environment: '/a', run: runId, for: 'human' })
  expectEvent(events, 'workflow.run-ended', { environment: '/a', run: runId, outcome: 'completed' })
})

it('Neustart der App über den Monitor: ein laufender Auftrag endet einmal unklar, ein weiterer Start meldet nichts', async () => {
  const data = createAppData((name) => join(folder, name))
  const open = (events: ReturnType<typeof recordingEvents>, execute: WorkflowExecutor['execute']) =>
    createRunMonitor({
      claimTicket: freeTickets,
      data: jsonWorkflows(data),
      environment: absolutePath('/a'),
      library: {
        list: emptyListing,
        version: async () => ({ file: 'snapshot', definition, revision: 'one', metadata: { targetNamespace: 'test' } })
      },
      authority: () => ({ allowed: true, level: 'full', connected: true }),
      executors: [{ available: () => true, execute }],
      changed: vi.fn(),
      events
    })
  const first = recordingEvents()
  // Der Auftrag kehrt nie zurück: Die App endet, während er läuft.
  const monitor = open(first, () => new Promise(() => undefined))
  const { plan } = value(await monitor.preview(version))
  const { runId } = value(await monitor.start({ plan, keys: plan.permissions.map((p) => p.key), values: {} }))
  await vi.waitFor(() => expect(first.names()).toContain('workflow.task-started'))
  const second = recordingEvents()
  open(second, async () => ({ value: { kind: 'complete' } }))
  expect(second.events.map((event) => [event.name, event.payload])).toEqual([
    ['workflow.task-ended', { environment: '/a', run: runId, task: 'a', outcome: 'unknown' }],
    ['workflow.run-ended', { environment: '/a', run: runId, outcome: 'unknown' }]
  ])
  const third = recordingEvents()
  open(third, async () => ({ value: { kind: 'complete' } }))
  expect(third.names()).toEqual([])
})

it.each([undefined, 'three'])(
  'hält im Journal fest, warum ein Schritt scheiterte; der Fehlerpfad gilt weiter: %s (REL-36, REL-39)',
  async (onError) => {
    const events = recordingEvents()
    const failing = {
      ...definition,
      nodes: definition.nodes
        .filter(({ id }) => id !== 'a')
        .map((node) =>
          node.id === 'b' ? { ...node, settings: { ...node.settings, ...(onError && { onError }) } } : node
        ),
      flows: [{ id: 'one', sourceId: 's', targetId: 'b' }, definition.flows[2]!]
    }
    const open = () =>
      createRunMonitor({
        claimTicket: freeTickets,
        data: jsonWorkflows(createAppData((name) => join(folder, name))),
        environment: absolutePath('/a'),
        library: {
          list: emptyListing,
          version: async () => ({
            file: 'snapshot',
            definition: failing,
            revision: 'one',
            metadata: { targetNamespace: 'test' }
          })
        },
        authority: () => ({ allowed: true, level: 'full', connected: true }),
        executors: [
          {
            available: () => true,
            execute: async () => ({ value: { kind: 'fail', blockedBy: 'unsupported-session' } })
          }
        ],
        changed: vi.fn(),
        events
      })
    const monitor = open()
    const { plan } = value(await monitor.preview(version))
    value(await monitor.start({ plan, keys: plan.permissions.map((p) => p.key), values: {} }))
    const outcome = onError ? 'completed' : 'failed'
    await vi.waitFor(() => expect(events.names().at(-1)).toBe('workflow.run-ended'))
    // Ein neuer Monitor liest den gespeicherten Lauf wieder, mit dem Grund.
    expect(value(open().list()).items[0]?.run.checkpoints.at(-1)).toMatchObject({
      kind: 'fail',
      blockedBy: 'unsupported-session',
      state: { status: outcome }
    })
  }
)
