import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAppData } from '@src/main/adapters/app-data'
import { createWorkflowRuns, createRunMonitor, type WorkflowExecutor } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { scheduleDue } from '@src/shared/workflows/triggers'

const shape = { x: 1, y: 1, width: 20, height: 30 }
const version = { id: 'def', version: '1' }
let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'triggers-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))
function ok<T extends object>(result: T): Exclude<T, { reason: string }>
function ok(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}
function setup(trigger: Record<string, unknown>, wait?: Record<string, unknown>) {
  const node: WorkflowDefinition = {
    ...version,
    name: 'Test',
    nodes: [
      { ...shape, id: 'start', kind: 'start', settings: { trigger } },
      { ...shape, id: 'job', kind: 'human', settings: { completion: wait ? 'result' : 'confirmation', wait } },
      { ...shape, id: 'end', kind: 'end' }
    ],
    lanes: [],
    flows: [
      { id: 'one', sourceId: 'start', targetId: 'job' },
      { id: 'two', sourceId: 'job', targetId: 'end' }
    ]
  }
  const document = { definition: node, file: 'file', revision: 'one', metadata: { targetNamespace: 'test' } }
  const actor: WorkflowExecutor = {
    available: () => true,
    execute: vi.fn(async () => ({ value: { kind: 'complete' as const } }))
  }
  const source = { now: 1_000_000, stamp: 'baseline', fingerprint: 'allowed' }
  const fresh = () =>
    createRunMonitor({
      data: createAppData((name) => join(directory, name)),
      environment: absolutePath('/a'),
      library: { version: async () => document },
      executors: [actor],
      authority: () => ({ allowed: true, level: 'full', connected: true, fingerprint: source.fingerprint }),
      changed: vi.fn(),
      triggers: { now: () => source.now, read: async () => source.stamp }
    })
  const monitor = fresh()
  const plan = async () => ok(await monitor.preview(version)).plan
  async function activate() {
    const p = await plan()
    return monitor.triggers.activate({ plan: p, values: {}, keys: p.permissions.map((row) => row.key) })
  }
  const list = () => ok(monitor.list()).items
  return { monitor, fresh, source, actor, document, plan, activate, list }
}

it('startet erst nach lokaler Freigabe und verarbeitet eine Änderung auch nach Neustart nur einmal', async () => {
  const { monitor, fresh, source, plan, activate, list } = setup({ kind: 'file', path: 'docs/a.md' })
  await monitor.tick()
  expect(list()).toEqual([])
  expect(await monitor.triggers.activate({ plan: await plan(), values: {}, keys: [] })).toEqual({ reason: 'denied' })
  ok(await activate())
  await monitor.tick()
  expect(list()).toEqual([])
  source.stamp = 'new'
  await Promise.all([monitor.tick(), monitor.tick()])
  await vi.waitFor(() => expect(list()[0]?.run.checkpoints.at(-1)?.state.status).toBe('completed'))
  await fresh().tick()
  expect(list()).toHaveLength(1)
})
it('setzt nach Entzug oder Profilwechsel aus und genehmigt niemals automatisch', async () => {
  const { monitor, source, activate, list } = setup({ kind: 'git' })
  ok(await activate())
  ok(monitor.revoke('file'))
  source.stamp = 'next'
  await monitor.tick()
  expect(list()).toHaveLength(0)
  expect(ok(monitor.triggers.status()).entries[0]?.status).toBe('paused')
  ok(await activate())
  source.fingerprint = 'other'
  source.stamp = 'next2'
  await monitor.tick()
  expect(list()).toHaveLength(0)
})
it('prüft Zuständigkeit und verweigert automatische Starts für manuelle Auslöser', async () => {
  const { activate } = setup({ kind: 'manual' })
  expect(await activate()).toHaveProperty('reason')
  const assigned = setup({ kind: 'git', owner: 'human:someone' })
  expect(await assigned.monitor.preview(version)).toEqual({ reason: 'denied' })
})
it('merkt verpasste Termine und führt erst nach bewusster Auswahl einen aus', async () => {
  const { source, activate, list, fresh } = setup({ kind: 'schedule', minutes: 1, missed: 'ask', limit: 3 })
  ok(await activate())
  source.now += 4 * 60000
  const restored = fresh()
  await restored.tick()
  expect(list()).toHaveLength(0)
  const row = ok(restored.triggers.status()).entries[0]
  if (!row) throw new Error('Aktivierung fehlt')
  expect(row.missed).toBe(4)
  ok(await restored.triggers.catchUp({ file: row.file, decision: 'latest', next: row.next }))
  await vi.waitFor(() => expect(list()).toHaveLength(1))
  expect(await restored.triggers.catchUp({ file: row.file, decision: 'latest', next: row.next })).toHaveProperty(
    'reason'
  )
})
it('unterscheidet alle Strategien für verpasste Termine', () => {
  const minutes = 1,
    limit = 2
  for (const [missed, count] of [
    ['skip', 0],
    ['latest', 1],
    ['bounded', 2],
    ['ask', 0]
  ] as const) {
    const decision = scheduleDue({ kind: 'schedule', minutes, limit, missed }, 60000, 240000)
    expect(decision.times).toHaveLength(count)
    expect(decision.missed).toBe(missed === 'ask' ? 4 : 0)
  }
})
it.each([
  { kind: 'timer', minutes: 1 },
  { kind: 'file', path: 'docs/result.md' }
])('wartet dauerhaft ohne eine interaktive Session zu starten', async (wait) => {
  const { monitor, source, actor, fresh, plan, list } = setup({ kind: 'manual' }, wait)
  const p = await plan()
  ok(await monitor.start({ plan: p, keys: p.permissions.map((r) => r.key), values: {} }))
  await vi.waitFor(() => expect(list()[0]?.run.checkpoints.at(-1)?.state.status).toBe('waiting'))
  const restored = fresh()
  await restored.tick()
  expect(list()[0]?.run.checkpoints.at(-1)?.state.status).toBe('waiting')
  source.now += 60000
  source.stamp = 'next'
  await restored.tick()
  await vi.waitFor(() => expect(list()[0]?.run.checkpoints.at(-1)?.state.status).toBe('completed'))
  expect(actor.execute).not.toHaveBeenCalled()
})

it('pausiert nach geänderter Fassung und behält die Wahl der zugewiesenen Person bei', async () => {
  const context = setup({ kind: 'git' })
  const actor = ok(context.monitor.triggers.status()).actor
  const start = context.document.definition.nodes[0]
  if (!start) throw new Error('Start fehlt')
  start.settings = { trigger: { kind: 'git', owner: actor } }
  ok(await context.activate())
  context.document.file = 'changed'
  context.source.stamp = 'new'
  await context.monitor.tick()
  expect(context.list()).toHaveLength(0)
  expect(ok(context.monitor.triggers.status()).entries[0]?.status).toBe('paused')
  ok(context.monitor.triggers.deactivate('file'))
  expect(ok(context.monitor.triggers.status()).entries).toEqual([])
})
it('weist einen rekursiven Abschluss als Auslöser zurück', async () => {
  const { activate } = setup({ kind: 'completion', workflowId: 'def' })
  expect(await activate()).toEqual({ reason: 'invalidDefinition' })
})
it('verweigert die Übernahme eines Zeitereignisses durch eine manuelle Antwort', async () => {
  const { monitor, plan, list } = setup({ kind: 'manual' }, { kind: 'timer', minutes: 1 })
  const p = await plan()
  const { runId } = ok(await monitor.start({ plan: p, keys: p.permissions.map((row) => row.key), values: {} }))
  await vi.waitFor(() => expect(list()[0]?.run.checkpoints.at(-1)?.state.status).toBe('waiting'))
  const pending = list()[0]?.run.checkpoints.at(-1)?.state.pending[0]
  if (!pending?.questionId) throw new Error('Zeitereignis fehlt')
  expect(
    monitor.control({
      kind: 'answer',
      runId,
      sequence: 2,
      invocationId: pending.invocationId,
      questionId: pending.questionId,
      answer: 'observed'
    })
  ).toEqual({ reason: 'denied' })
})

it('überspringt über Aufrufe vermittelte Zyklen und übernimmt unabhängige Abschlüsse nur einmal', async () => {
  const context = setup({ kind: 'completion', workflowId: 'child' })
  const runs = createWorkflowRuns(
    createAppData((name) => join(directory, name)),
    absolutePath('/a')
  )
  function finish(id: string, runId: string, parent?: string) {
    const simple: WorkflowDefinition = {
      id,
      version: 'v1',
      name: 'Test',
      nodes: [
        { ...shape, id: 'a', kind: 'start' },
        { ...shape, id: 'b', kind: 'end' }
      ],
      lanes: [],
      flows: [{ id: 'one', sourceId: 'a', targetId: 'b' }]
    }
    ok(runs.start(simple, runId, {}, undefined, undefined, parent ? { runId: parent, sequence: 1 } : undefined))
  }
  finish('child', 'baseline')
  ok(await context.activate())
  finish('def', 'parent')
  finish('child', 'nested', 'parent')
  await context.monitor.tick()
  expect(context.actor.execute).not.toHaveBeenCalled()
  finish('child', 'independent')
  await context.monitor.tick()
  await vi.waitFor(() => expect(context.actor.execute).toHaveBeenCalledOnce())
  await context.monitor.tick()
  expect(context.actor.execute).toHaveBeenCalledOnce()
})
