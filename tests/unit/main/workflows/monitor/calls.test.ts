// Der Aufruf eines Workflows über Neustart, Blockade und lange Dauer hinweg (workflows/66).
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { createRunMonitor, createServiceExecutor, createWorkflowRuns, type WorkflowExecutor } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { memoryFiles } from '@tests/fakes/memory-files'
import { freeTickets } from '@tests/fakes/ticket-claims'
import { fakeSetupShell } from '@tests/fakes/setup-shell'
import { emptyListing } from '@tests/fakes/workflow-library'

let folder = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'calls-'))
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(folder, { recursive: true, force: true })
})

const WAIT = { timeout: 5000 }
const box = { x: 0, y: 0, width: 40, height: 40 }
const outputs = [{ name: 'urteil', type: 'string', required: true }]

/** Start, eine Aufgabe, Ende; mit `after` folgt nach dem Aufruf ein Schritt, der den Rückgabewert braucht. */
function model(id: string, task: WorkflowNode, after?: WorkflowNode): WorkflowDefinition {
  const tasks = after ? [task, after] : [task]
  const nodes: WorkflowNode[] = [{ ...box, id: 'start', kind: 'start' }, ...tasks, { ...box, id: 'end', kind: 'end' }]
  const flows = nodes.slice(1).map((n, i) => ({ id: `f${i}`, sourceId: nodes[i]?.id ?? '', targetId: n.id }))
  return { id, name: id, version: 'v1', lanes: [], nodes, flows }
}
function call(settings: Record<string, unknown> = {}, id = 'kind'): WorkflowNode {
  const target = { calledWorkflowId: id, calledVersion: 'v1' }
  return { ...box, id: 'aufruf', kind: 'call', ...target, settings: { calledFile: id, outputs, ...settings } }
}
const human = (id: string, settings: Record<string, unknown> = {}): WorkflowNode => ({
  ...box,
  id,
  kind: 'human',
  settings: { completion: 'confirmation', ...settings }
})

function ok<T extends object>(result: T): Exclude<T, { reason: string }>
function ok(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}

/** Eine neue Fassung liegt in einer neuen Datei. */
const files = new Map<string, string>()
function setup(timeout?: number) {
  files.clear()
  const docs = new Map(
    [
      model('eltern', call(timeout ? { timeout } : {}), human('danach')),
      model('kind', human('pruefen', { outputs }))
    ].map((doc) => [doc.id, doc])
  )
  const reply = vi.fn<WorkflowExecutor['execute']>(async ({ node, command }) => {
    if (command.kind === 'execute') return { value: { kind: 'ask', questionId: 'frage' } }
    const answer = node.id === 'pruefen' ? { outputs: { urteil: command.answer } } : {}
    return { value: { kind: 'complete', ...answer } }
  })
  const service = createServiceExecutor({
    files: memoryFiles({}),
    shell: fakeSetupShell(),
    workflow: async (input) => (input.callChild ? input.callChild(input) : { kind: 'reject' })
  })
  /** Jeder Aufruf steht für einen Start der App auf denselben Daten. */
  function open() {
    const monitor = createRunMonitor({
      data: jsonWorkflows(createAppData((name) => join(folder, name))),
      environment: absolutePath('/a'),
      library: {
        list: emptyListing,
        version: async ({ id }) => {
          const definition = docs.get(id)
          if (!definition) throw new Error('Unbekannter Workflow')
          return { file: files.get(id) ?? id, definition, revision: 'eins', metadata: { targetNamespace: 'test' } }
        }
      },
      authority: () => ({ allowed: true, level: 'full', connected: true }),
      claimTicket: freeTickets,
      executors: [{ available: (node) => node.kind === 'human', execute: reply }, service],
      changed: vi.fn()
    })
    const run = (id: string) => ok(monitor.list()).items.find((item) => item.run.definition.id === id)?.run
    const last = (id: string) => run(id)?.checkpoints.at(-1)
    const status = (id: string) => last(id)?.state.status
    const at = (id: string) => {
      const point = last(id)
      const invocationId = point?.state.pending[0]?.invocationId
      if (!point || !invocationId) throw new Error('Kein offener Schritt')
      return { runId: point.state.runId, sequence: point.sequence, invocationId }
    }
    const answer = async (id: string, text: string) =>
      ok(await monitor.control({ kind: 'answer', ...at(id), questionId: 'frage', answer: text }))
    return { monitor, last, status, at, answer }
  }
  return { open, reply, docs }
}

/** Startet den Elternlauf mit freigegebenem Teilworkflow und wartet, bis dessen Frage offen ist. */
async function started(app: ReturnType<ReturnType<typeof setup>['open']>) {
  const { plan, calls } = ok(await app.monitor.preview({ id: 'eltern', version: 'v1' }))
  const granted = calls.map((item) => ({ plan: item.plan, keys: item.plan.permissions.map((p) => p.key) }))
  const keys = plan.permissions.map((p) => p.key)
  ok(await app.monitor.start({ plan, keys, calls: granted, values: {} }))
  await vi.waitFor(() => expect(app.status('kind')).toBe('waiting'), WAIT)
}

it('wartet nach einem Neustart weiter und übernimmt die Rückgabewerte', async () => {
  const { open } = setup()
  await started(open())
  const next = open()
  await next.monitor.open()
  expect(next.status('eltern')).toBe('running')
  await next.answer('kind', 'bestanden')
  await vi.waitFor(() => expect(next.status('eltern')).toBe('waiting'), WAIT)
  expect(next.last('eltern')?.state.values).toMatchObject({ 'aufruf.urteil': 'bestanden' })
  await next.answer('eltern', 'ja')
  await vi.waitFor(() => expect(next.status('eltern')).toBe('completed'), WAIT)
})

it('übernimmt beim Öffnen das Ergebnis eines Laufs, der ohne wartenden Aufrufer endete', async () => {
  const { open } = setup()
  const first = open()
  await started(first)
  const { runId, sequence, invocationId } = first.at('kind')
  // Nur das Journal kennt das Ende des Teillaufs, wie nach einem Absturz direkt danach.
  const runs = createWorkflowRuns(jsonWorkflows(createAppData((name) => join(folder, name))), absolutePath('/a'))
  const address = { runId, revision: 0 }
  const step = { ...address, kind: 'answer', invocationId, questionId: 'frage', answer: 'bestanden' } as const
  const resumed = ok(runs.apply(step, sequence)).commands[0]
  if (!resumed) throw new Error('Auftrag fehlt')
  const done = { ...address, kind: 'complete', invocationId: resumed.invocationId } as const
  ok(runs.apply({ ...done, outputs: { urteil: 'bestanden' } }, sequence + 1))

  const next = open()
  expect(next.status('eltern')).toBe('blocked')
  await next.monitor.open()
  await vi.waitFor(() => expect(next.status('eltern')).toBe('waiting'), WAIT)
  expect(next.last('eltern')?.state.values).toMatchObject({ 'aufruf.urteil': 'bestanden' })
})

it('wartet weiter, wenn ein Schritt des Teillaufs scheitert und wiederholt wird', async () => {
  const { open, reply } = setup()
  reply.mockResolvedValueOnce({ value: { kind: 'fail' } })
  const app = open()
  const { plan, calls } = ok(await app.monitor.preview({ id: 'eltern', version: 'v1' }))
  const granted = calls.map((item) => ({ plan: item.plan, keys: item.plan.permissions.map((p) => p.key) }))
  ok(await app.monitor.start({ plan, keys: plan.permissions.map((p) => p.key), calls: granted, values: {} }))
  await vi.waitFor(() => expect(app.status('kind')).toBe('failed'), WAIT)
  expect(app.status('eltern')).toBe('running')
  ok(await app.monitor.control({ kind: 'retry', ...app.at('kind') }))
  await vi.waitFor(() => expect(app.status('kind')).toBe('waiting'), WAIT)
  await app.answer('kind', 'bestanden')
  await vi.waitFor(() => expect(app.status('eltern')).toBe('waiting'), WAIT)
  expect(app.last('eltern')?.state.values).toMatchObject({ 'aufruf.urteil': 'bestanden' })
})

it('verlangt den Abgleich, wenn der Teillauf nach einem Neustart abgebrochen wird', async () => {
  const { open } = setup()
  await started(open())
  const next = open()
  const { runId, sequence } = next.at('kind')
  ok(await next.monitor.control({ kind: 'cancel', runId, sequence }))
  expect(next.status('eltern')).toBe('blocked')
  expect(next.last('eltern')?.state.pending[0]?.status).toBe('unknown')
})

it('läuft ohne Frist unbegrenzt', async () => {
  const { open } = setup()
  vi.useFakeTimers()
  const app = open()
  const begin = started(app)
  await vi.advanceTimersByTimeAsync(100)
  await begin
  await vi.advanceTimersByTimeAsync(24 * 60 * 60_000)
  expect(app.status('kind')).toBe('waiting')
  expect(app.status('eltern')).toBe('running')
})

it.each([false, true])('beendet den Aufruf nach der gesetzten Frist (nach einem Neustart: %s)', async (restarted) => {
  const { open } = setup(2)
  vi.useFakeTimers()
  let app = open()
  const begin = started(app)
  await vi.advanceTimersByTimeAsync(100)
  await begin
  await vi.advanceTimersByTimeAsync(60_000)
  if (restarted) {
    app = open()
    await app.monitor.open()
  }
  expect(app.status('kind')).toBe('waiting')
  await vi.advanceTimersByTimeAsync(60_000)
  expect(app.status('kind')).toBe('cancelled')
  expect(app.last('eltern')?.state.pending[0]?.status).toBe('unknown')
})

it('zeigt die Rechte über zwei Ebenen, gibt sie mit dem Start frei und verlangt sie für eine neue Fassung neu', async () => {
  const { open, docs } = setup()
  docs.set('grosseltern', model('grosseltern', call({ outputs: [] }, 'eltern')))
  const app = open()
  const target = { id: 'grosseltern', version: 'v1' }
  const { plan, calls } = ok(await app.monitor.preview(target))
  expect(calls.map((item) => [item.plan.id, item.plan.version, item.granted])).toEqual([
    ['eltern', 'v1', false],
    ['kind', 'v1', false]
  ])
  const keys = plan.permissions.map((p) => p.key)
  const granted = calls.map((item) => ({ plan: item.plan, keys: item.plan.permissions.map((p) => p.key) }))
  expect(await app.monitor.start({ plan, keys, calls: granted.slice(0, 1), values: {} })).toEqual({
    reason: 'denied',
    workflow: 'kind'
  })
  expect(app.status('grosseltern')).toBeUndefined()
  ok(await app.monitor.start({ plan, keys, calls: granted, values: {} }))
  await vi.waitFor(() => expect(app.status('kind')).toBe('waiting'), WAIT)
  expect(ok(await app.monitor.preview(target)).calls.every((item) => item.granted)).toBe(true)

  files.set('kind', 'kind-neu')
  const renewed = ok(await app.monitor.preview(target)).calls
  expect(renewed.map((item) => item.granted)).toEqual([true, false])
})
