import { freeTickets } from '@tests/fakes/ticket-claims'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAppData } from '@src/main/adapters/app-data'
import { APP_FILES } from '@src/main/ports/app-data'
import { createRunMonitor, createWorkflowRuns, type WorkflowExecutor } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import type { WorkflowRun } from '@src/shared/workflows/journal'
import { emptyListing } from '@tests/fakes/workflow-library'

let folder = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'child-family-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))
const environment = absolutePath('/work')
const shape = { x: 0, y: 0, width: 40, height: 30 }
function model(id: string): WorkflowDefinition {
  return {
    id,
    name: id,
    version: 'v1',
    lanes: [],
    nodes: [
      { ...shape, id: 's', kind: 'start' },
      { ...shape, id: 'job', kind: 'human', settings: { completion: 'confirmation' } },
      { ...shape, id: 'e', kind: 'end' }
    ],
    flows: [
      { id: 'one', sourceId: 's', targetId: 'job' },
      { id: 'two', sourceId: 'job', targetId: 'e' }
    ]
  }
}
function ok<T extends object>(result: T): Exclude<T, { reason: string }>
function ok(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}
function setup() {
  const data = createAppData((name) => join(folder, name))
  const runs = createWorkflowRuns(jsonWorkflows(data), environment)
  const execute = vi.fn<WorkflowExecutor['execute']>(async () => ({ value: { kind: 'complete' } }))
  function open() {
    return createRunMonitor({
      claimTicket: freeTickets,
      data: jsonWorkflows(data),
      environment,
      library: {
        list: emptyListing,
        version: async ({ id }) => ({
          file: id,
          revision: 'one',
          metadata: { targetNamespace: 'test' },
          definition: model(id)
        })
      },
      authority: () => ({ allowed: true, level: 'full', connected: true }),
      executors: [{ available: () => true, execute }],
      changed: vi.fn(),
      triggers: { now: () => 1000, read: async () => undefined }
    })
  }
  function read(id: string) {
    return ok(runs.get(id)).run
  }
  function last(id: string) {
    const point = read(id).checkpoints.at(-1)
    if (!point) throw new Error('Prüfpunkt fehlt')
    return point
  }
  function start(id: string, parent?: string, doc = model(id)) {
    const source = parent ? { runId: parent, sequence: last(parent).sequence } : undefined
    const cmd = ok(runs.start(doc, id, { source })).commands[0]
    if (!cmd) throw new Error('Auftrag fehlt')
    return { runId: id, revision: 0, invocationId: cmd.invocationId }
  }
  function wait(id: string, parent: string) {
    const ref = start(id, parent)
    ok(runs.apply({ ...ref, kind: 'ask', questionId: 'q' }, 1))
    return ref
  }
  return { data, runs, open, read, last, start, wait, execute }
}
it.each([
  ['stop', 'stopped'],
  ['cancel', 'cancelled']
] as const)(
  'überträgt %s nach Neustart auf alle Aufrufe, aber nicht auf Abzweigung und Neustart',
  async (kind, status) => {
    const { runs, start, last, read, wait, open, execute } = setup()
    start('root')
    const branch = start('branch', 'root')
    ok(runs.apply({ ...branch, kind: 'fail' }, 1))
    const ref = wait('inner', 'branch')
    ok(runs.fork('inner', 2, 'fork'))
    ok(runs.restart('branch', 2, 'restart'))
    wait('outside', 'restart')
    const monitor = open()
    const prior = last('root')
    ok(await monitor.control({ kind, runId: 'root', sequence: prior.sequence }))
    for (const id of ['root', 'branch', 'inner']) expect(last(id).state.status).toBe(status)
    expect(read('inner').source?.kind).toBe('call')
    expect(read('fork').source?.kind).toBe('fork')
    expect(read('restart').source?.kind).toBe('restart')
    expect(last('fork').state.status).toBe('blocked')
    expect(last('restart').state.status).toBe('blocked')
    expect(last('outside').state.status).toBe('waiting')
    expect(
      await monitor.control({
        kind: 'answer',
        runId: 'inner',
        sequence: last('inner').sequence,
        invocationId: ref.invocationId,
        questionId: 'q',
        answer: 'yes'
      })
    ).toHaveProperty('reason')
    const count = read('inner').checkpoints.length
    open()
    expect(read('inner').checkpoints).toHaveLength(count)
    expect(execute).not.toHaveBeenCalled()
  }
)

it('beendet alte abgetrennte Timer vor dem ersten Poll ohne erneute Aktivierung', async () => {
  const { data, runs, start, last, open, execute } = setup()
  const root = start('root')
  const timer = model('timer')
  const task = timer.nodes[1]
  if (!task) throw new Error('Warteaufgabe fehlt')
  task.settings = { wait: { kind: 'timer', minutes: 1 }, completion: 'result' }
  const waiting = start('timer', 'root', timer)
  ok(runs.apply({ ...waiting, kind: 'ask', questionId: JSON.stringify({ wait: true, due: 100, stamp: '' }) }, 1))
  const before = ok(runs.list()).runs
  ok(runs.apply({ runId: root.runId, revision: root.revision, kind: 'cancel' }, 1))
  expect(last('root').state.status).toBe('cancelled')
  // Alter Stand: Nur der Abbruch des Elternlaufs erreichte die Datei.
  const historical = before.map((run) => {
    const snapshot: WorkflowRun = run.runId === 'root' ? ok(runs.get('root')).run : run
    if (snapshot.source) delete snapshot.source.kind
    return { environment, run: snapshot }
  })
  data.update(APP_FILES.workflowRuns, () => ({ runs: historical }))
  const recovered = open()
  await recovered.tick()
  expect(last('timer').state.status).toBe('cancelled')
  expect(last('timer').kind).toBe('cancel')
  expect(execute).not.toHaveBeenCalled()
  const next = open()
  await next.tick()
  expect(last('timer').sequence).toBe(3)
})

it('verweigert einen verspäteten Aufruf nach dem Abbruch und unter einer unbekannten Elternkennung', () => {
  const { runs, start, last } = setup()
  start('root')
  ok(runs.apply({ kind: 'cancel', runId: 'root', revision: 0 }, 1))
  for (const parent of ['root', 'missing']) {
    const result = runs.start(model('child'), 'late', { source: { runId: parent, sequence: 1 } })
    expect(result).toEqual({ reason: 'invalidTransition' })
  }
  expect(runs.get('late')).toEqual({ reason: 'missing' })
  expect(last('root').sequence).toBe(2)
})

it('speichert einen Abbruch unteilbar und lässt schon abgeschlossene Kinder unverändert', () => {
  const { data, runs, start, last, wait } = setup()
  start('root')
  wait('first', 'root')
  const done = start('second', 'root')
  ok(runs.apply({ ...done, kind: 'complete' }, 1))
  const cancel = { kind: 'cancel' as const, runId: 'root', revision: 0 }
  const writes = vi.spyOn(data, 'update').mockReturnValueOnce({ ok: false, reason: 'io' })
  expect(runs.apply(cancel, 1)).toEqual({ reason: 'unavailable' })
  expect(last('root').state.status).toBe('running')
  expect(last('first').state.status).toBe('waiting')
  writes.mockClear()
  ok(runs.apply(cancel, 1))
  expect(writes).toHaveBeenCalledOnce()
  expect(last('first').state.status).toBe('cancelled')
  expect(last('second').kind).toBe('complete')
  expect(runs.apply(cancel, 2)).toEqual({ reason: 'invalidTransition' })
  expect(last('first').sequence).toBe(3)
})

it('weist eine nachträglich zur unabhängigen Kopie umgedeutete Aufrufquelle zurück', () => {
  const { data, runs, start, read } = setup()
  start('root')
  start('inner', 'root')
  const child = read('inner')
  if (!child.source) throw new Error('Quelle fehlt')
  child.source.kind = 'fork'
  data.update(APP_FILES.workflowRuns, () => ({ runs: [{ environment, run: child }] }))
  expect(runs.list()).toEqual({ reason: 'corrupt' })
})

it.each(['sequence', 'identity', 'node', 'version'] as const)(
  'lehnt einen beschädigten Kindprüfpunkt ab (%s)',
  (field) => {
    const { runs, start, read, data } = setup()
    start('root')
    start('inner', 'root')
    const run = read('inner')
    const checkpoint = run.checkpoints[0]
    if (!checkpoint) throw new Error('Prüfpunkt fehlt')
    if (field === 'sequence') checkpoint.sequence = 2
    if (field === 'identity') checkpoint.state.runId = 'other'
    if (field === 'node') checkpoint.state.completed.push('unknown')
    if (field === 'version') delete run.definition.version
    data.update(APP_FILES.workflowRuns, () => ({ runs: [{ environment, run }] }))
    expect(runs.list()).toEqual({ reason: 'corrupt' })
  }
)
