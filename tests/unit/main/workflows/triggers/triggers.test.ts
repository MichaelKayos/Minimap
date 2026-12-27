import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAppData } from '@src/main/adapters/app-data'
import { createWorkflowRuns } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { scheduleDue } from '@src/shared/workflows/triggers'
import { harness, ok, shape, version } from './trigger-harness'

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'triggers-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))
const setup = (trigger: Record<string, unknown>, wait?: Record<string, unknown>) => harness(directory, trigger, wait)
const docs = { environment: '/a', folder: 'docs' }
const head = { environment: '/a', checkout: '', from: 'a'.repeat(40), to: 'b'.repeat(40), branch: 'main' }

it('startet erst nach lokaler Freigabe und verarbeitet eine Änderung auch nach Neustart nur einmal', async () => {
  const { monitor, fresh, source, plan, activate, list, deliver, happen } = setup({ kind: 'file', path: 'docs/a.md' })
  await deliver('files.changed', docs)
  expect(list()).toEqual([])
  expect(await monitor.triggers.activate({ plan: await plan(), values: {}, keys: [] })).toEqual({ reason: 'denied' })
  ok(await activate())
  await deliver('files.changed', docs)
  expect(list()).toEqual([])
  source.stamp = 'new'
  const event = happen('files.changed', docs)
  await Promise.all([monitor.wake(event), monitor.wake(event)])
  await vi.waitFor(() => expect(list()[0]?.run.checkpoints.at(-1)?.state.status).toBe('completed'))
  await fresh().open()
  expect(list()).toHaveLength(1)
})
it('setzt nach Entzug oder Profilwechsel aus und genehmigt niemals automatisch', async () => {
  const { monitor, source, activate, list, deliver } = setup({ kind: 'git' })
  ok(await activate())
  ok(monitor.revoke('file'))
  source.stamp = 'next'
  await deliver('git.head-moved', head)
  expect(list()).toHaveLength(0)
  expect(ok(monitor.triggers.status()).entries[0]?.status).toBe('paused')
  ok(await activate())
  source.fingerprint = 'other'
  source.stamp = 'next2'
  await deliver('git.head-moved', head)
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
  const { monitor, source, actor, fresh, plan, list, deliver } = setup({ kind: 'manual' }, wait)
  const p = await plan()
  ok(await monitor.start({ plan: p, keys: p.permissions.map((r) => r.key), values: {} }))
  await vi.waitFor(() => expect(list()[0]?.run.checkpoints.at(-1)?.state.status).toBe('waiting'))
  const restored = fresh()
  await restored.tick()
  expect(list()[0]?.run.checkpoints.at(-1)?.state.status).toBe('waiting')
  source.now += 60000
  source.stamp = 'next'
  // Der Zeitgeber an der Uhr, die Datei auf ihr Ereignis.
  if (wait.kind === 'timer') await restored.tick()
  else await deliver('files.changed', docs, restored)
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
  await context.deliver('git.head-moved', head)
  expect(context.list()).toHaveLength(0)
  expect(ok(context.monitor.triggers.status()).entries[0]?.status).toBe('paused')
  ok(await context.monitor.triggers.deactivate('file'))
  expect(ok(context.monitor.triggers.status()).entries).toEqual([])
})
it('nennt den Kreis als Grund, wenn sich ein eingeschalteter Workflow selbst auslösen würde', async () => {
  const context = setup({ kind: 'git' })
  ok(await context.activate())
  const start = context.document.definition.nodes[0]
  if (!start) throw new Error('Start fehlt')
  start.settings = { trigger: { kind: 'completion', workflowId: 'def' } }
  context.source.stamp = 'new'
  await context.deliver('git.head-moved', head)
  expect(ok(context.monitor.triggers.status()).entries[0]).toMatchObject({ status: 'paused', reason: 'cycle' })
})
it('weist einen rekursiven Abschluss als Auslöser zurück', async () => {
  const { activate } = setup({ kind: 'completion', workflowId: 'def' })
  expect(await activate()).toEqual({ reason: 'loop' })
})
it('verweigert die Übernahme eines Zeitereignisses durch eine manuelle Antwort', async () => {
  const { monitor, plan, list } = setup({ kind: 'manual' }, { kind: 'timer', minutes: 1 })
  const p = await plan()
  const { runId } = ok(await monitor.start({ plan: p, keys: p.permissions.map((row) => row.key), values: {} }))
  await vi.waitFor(() => expect(list()[0]?.run.checkpoints.at(-1)?.state.status).toBe('waiting'))
  const pending = list()[0]?.run.checkpoints.at(-1)?.state.pending[0]
  if (!pending?.questionId) throw new Error('Zeitereignis fehlt')
  expect(
    await monitor.control({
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
  const runs = createWorkflowRuns(jsonWorkflows(createAppData((name) => join(directory, name))), absolutePath('/a'))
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
    ok(runs.start(simple, runId, { source: parent ? { runId: parent, sequence: 1 } : undefined }))
  }
  finish('child', 'baseline')
  ok(await context.activate())
  finish('def', 'parent')
  finish('child', 'nested', 'parent')
  const ended = (run: string) => context.deliver('workflow.run-ended', { environment: '/a', run, outcome: 'completed' })
  await ended('nested')
  expect(context.actor.execute).not.toHaveBeenCalled()
  finish('child', 'independent')
  await ended('independent')
  await vi.waitFor(() => expect(context.actor.execute).toHaveBeenCalledOnce())
  await ended('independent')
  expect(context.actor.execute).toHaveBeenCalledOnce()
})
