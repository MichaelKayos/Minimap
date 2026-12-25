import { freeTickets } from '@tests/fakes/ticket-claims'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { afterEach, beforeEach, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAppData } from '@src/main/adapters/app-data'
import { createRunMonitor, type WorkflowExecutor } from '@src/main/workflows'
import { type Interceptors } from '@src/main/workflows/intercept/registry'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { recordingEvents } from '@tests/fakes/event-sink'
import { emptyListing } from '@tests/fakes/workflow-library'

// Eingriffe vor Lauf und Aufgabe (architecture/136) über den Monitor: Journal, Ereignisse, Wiederholen, Überspringen.

const box = { x: 1, y: 1, width: 20, height: 30 }
const version = { id: 'def', version: '1' }
const definition: WorkflowDefinition = {
  ...version,
  name: 'Test',
  settings: { startFields: [{ name: 'name', type: 'string', default: 'alt' }] },
  nodes: [
    { ...box, id: 's', kind: 'start' },
    { ...box, id: 'p', kind: 'prompt', settings: { prompt: 'Baue {{start.name}}', completion: 'confirmation' } },
    { ...box, id: 'end', kind: 'end' }
  ],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'p' },
    { id: 'two', sourceId: 'p', targetId: 'end' }
  ],
  lanes: []
}
let folder = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'monitor-intercept-'))
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(folder, { recursive: true, force: true })
})
export function value<T extends object>(result: T): Exclude<T, { reason: string }>
export function value(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}

export function setup(interceptors?: Interceptors) {
  const events = recordingEvents()
  const seen: string[] = []
  const executor: WorkflowExecutor = {
    available: () => true,
    async execute(input) {
      seen.push(String(input.node.settings?.['prompt']))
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
    events,
    interceptors
  })
  const run = (id: string) => value(monitor.list()).items.find((item) => item.run.runId === id)?.run
  const last = (id: string) => run(id)?.checkpoints.at(-1)
  async function start() {
    const { plan } = value(await monitor.preview(version))
    return value(await monitor.start({ plan, keys: plan.permissions.map((p) => p.key), values: {} })).runId
  }
  return { events, seen, monitor, run, last, start }
}
