import { freeTickets } from '@tests/fakes/ticket-claims'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAppData } from '@src/main/adapters/app-data'
import { fakeWorkflowHttp } from '@tests/fakes/workflow-http'
import { repetitions } from '@src/shared/workflow/repeat-check'
import { compareBasis } from '@src/shared/workflow/evidence-basis'
import { ticket } from '@tests/unit/builders'
import { memoryFiles } from '@tests/fakes/memory-files'
import {
  createExternalExecutor,
  createRunMonitor,
  type WorkflowExecutor,
  type PrepareWorkspace
} from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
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
  folder = mkdtempSync(join(tmpdir(), 'monitor-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))
function value<T extends object>(result: T): Exclude<T, { reason: string }>
function value(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}
function setup(executors: WorkflowExecutor[], prepareWorkspace?: PrepareWorkspace, published = definition) {
  const changed = vi.fn()
  const manualRepeat = vi.fn()
  const monitor = createRunMonitor({
    claimTicket: freeTickets,
    manualRepeat,
    data: jsonWorkflows(createAppData((name) => join(folder, name))),
    environment: absolutePath('/a'),
    library: {
      list: emptyListing,
      version: async () => ({
        file: 'snapshot',
        definition: published,
        revision: 'one',
        metadata: { targetNamespace: 'test' }
      })
    },
    authority: () => ({ allowed: true, level: 'full', connected: true }),
    executors,
    prepareWorkspace,
    changed
  })
  const list = () => value(monitor.list()).items
  const state = () => list()[0]?.run.checkpoints.at(-1)?.state
  async function start() {
    const { plan } = value(await monitor.preview(version))
    const keys = plan.permissions.map((p) => p.key)
    return value(await monitor.start({ plan, keys, values: {} }))
  }
  return { monitor, list, state, changed, start, manualRepeat }
}

it('startet erst nach Auswahl aller Rechte und setzt nach einer menschlichen Antwort genau einmal fort', async () => {
  const seen: string[] = []
  const { monitor, start, state, changed } = setup([
    {
      available: () => true,
      async execute(input) {
        seen.push(input.node.id)
        if (input.node.id === 'a' && input.command.kind === 'execute')
          return { value: { kind: 'ask', questionId: 'q' } }
        if (input.command.kind === 'resume') expect(input.questionId).toBe('q')
        return { value: { kind: 'complete', outputs: { approved: true } } }
      }
    }
  ])
  const { plan } = value(await monitor.preview(version))
  expect(await monitor.start({ plan, keys: [], values: {} })).toEqual({ reason: 'denied' })
  const { runId } = await start()
  await vi.waitFor(() => expect(state()?.status).toBe('waiting'))
  const id = state()?.pending[0]?.invocationId ?? 0
  const reply = { kind: 'answer' as const, runId, sequence: 2, invocationId: id, questionId: 'q', answer: 'yes' }
  value(await monitor.control(reply))
  await vi.waitFor(() => expect(state()?.status).toBe('completed'))
  expect(await monitor.control(reply)).toHaveProperty('reason')
  expect(seen).toEqual(['a', 'a', 'b'])
  expect(changed).toHaveBeenCalled()
})

it('wiederholt nur eine bereits freigegebene Fassung und bindet das Journal an den Prüfpunkt', async () => {
  const { monitor, start, list, state, manualRepeat } = setup([
    { available: () => true, execute: async () => ({ value: { kind: 'complete' } }) }
  ])
  const input = { ...version, path: '.scratch/demo/issues/01-test.md', index: 0, hash: 'v1', head: 'a'.repeat(40) }
  expect(await monitor.repeat(input, async () => true)).toEqual({ reason: 'denied' })
  expect(list()).toEqual([])
  await start()
  await vi.waitFor(() => expect(state()?.status).toBe('completed'))
  expect(await monitor.repeat(input, async () => false)).toEqual({ reason: 'changed' })
  const { runId } = value(await monitor.repeat(input, async () => true))
  expect(manualRepeat).toHaveBeenCalledExactlyOnceWith(input.path)
  await vi.waitFor(() => expect(state()?.status).toBe('completed'))
  expect(list()[0]?.run).toMatchObject({ runId, review: input })
  const point = ticket({
    path: input.path,
    hash: input.hash,
    criteria: [
      {
        label: 'Dialog',
        checked: true,
        plan: { kind: 'standard', expectation: 'OK', reference: { kind: 'workflow', ...version } }
      }
    ]
  })
  expect(repetitions(point, list()).get(0)).toEqual({ input, runId, outcome: 'passed' })
  expect(repetitions({ ...point, criteria: [...point.criteria, ...point.criteria] }, list()).get(1)).toEqual({
    input: { ...input, index: 1 },
    runId,
    outcome: 'passed'
  })
  const file = list()[0]!.run.approved!.file
  await monitor.revoke(file)
  expect(await monitor.repeat(input, async () => true)).toEqual({ reason: 'denied' })
  expect(list()).toHaveLength(2)
})

it('misst ausschließlich lokale Regeln und verwirft die Grundlage nach Eingabe- oder Laufzeitwechsel', async () => {
  const rule: WorkflowDefinition = {
    ...version,
    name: 'Freigabe',
    lanes: [],
    settings: { startFields: [{ name: 'go', type: 'boolean', default: true }] },
    nodes: [
      { ...box, id: 's', kind: 'start' },
      { ...box, id: 'decision', kind: 'exclusive' },
      { ...box, id: 'end', kind: 'end' },
      definition.nodes[1]!
    ],
    flows: [
      { id: 'one', sourceId: 's', targetId: 'decision' },
      { id: 'two', sourceId: 'decision', targetId: 'end', condition: 'start.go == true' },
      { id: 'fallback', sourceId: 'decision', targetId: 'a' },
      { id: 'confirmed', sourceId: 'a', targetId: 'end' }
    ]
  }
  const { monitor, state, start } = setup([{ available: () => true, execute: vi.fn() }], undefined, rule)
  await start()
  const input = { ...version, path: 'ticket', hash: 'ticketversion', index: 0, head: 'a'.repeat(40) }
  const { runId } = value(await monitor.repeat(input, async () => true))
  expect(state()?.status).toBe('completed')
  const criterion = { label: 'Freigabe', checked: true }
  const tree = { head: 'b'.repeat(40), uncommitted: [] }
  const compare = async () => {
    const pair = await monitor.basis(runId, tree.head)
    return compareBasis(pair ? { ...pair, criterion, tree } : undefined, criterion, tree, input.head)
  }
  expect(await compare()).toBe('unchanged')
  expect(await setup([], undefined, rule).monitor.basis(runId, tree.head)).toBeNull()
  rule.settings = { startFields: [{ name: 'go', type: 'boolean', default: false }] }
  expect(await compare()).toBe('changed')
})

it('belegt die automatische Wiederholung nur einmal über parallele Meldungen und einen Neustart', async () => {
  const actor: WorkflowExecutor = { available: () => true, execute: async () => ({ value: { kind: 'complete' } }) }
  const { monitor, start, state, list, manualRepeat } = setup([actor])
  const input = { ...version, path: '.scratch/demo/issues/01-test.md', index: 0, hash: 'v1', head: 'a'.repeat(40) }
  await start()
  await vi.waitFor(() => expect(state()?.status).toBe('completed'))
  const repeat = () => monitor.repeat(input, async () => true, undefined, true)
  const [a, b] = await Promise.all([repeat(), repeat()])
  expect(value(a).runId).toBe(value(b).runId)
  expect(manualRepeat).not.toHaveBeenCalled()
  await vi.waitFor(() => expect(state()?.status).toBe('completed'))
  const restarted = setup([actor])
  expect(await restarted.monitor.repeat(input, async () => true, undefined, true)).toEqual(a)
  expect(list()).toHaveLength(2)
  expect(
    await restarted.monitor.repeat({ ...input, head: 'b'.repeat(40) }, async () => true, undefined, true)
  ).not.toEqual(a)
  await vi.waitFor(() => expect(state()?.status).toBe('completed'))
  expect(list()).toHaveLength(3)
})

it('prüft den Widerruf unmittelbar nach der Standprüfung und lässt einen Abbruch bestehen', async () => {
  const { monitor, start, state, list } = setup([
    { available: () => true, execute: async () => ({ value: { kind: 'ask', questionId: 'q' } }) }
  ])
  const input = { ...version, path: '.scratch/demo/issues/01-test.md', index: 0, hash: 'v1', head: 'a'.repeat(40) }
  await start()
  await vi.waitFor(() => expect(state()?.status).toBe('waiting'))
  const result = value(await monitor.repeat(input, async () => true, undefined, true))
  await vi.waitFor(() => expect(state()?.status).toBe('waiting'))
  value(await monitor.control({ kind: 'cancel', runId: result.runId, sequence: list()[0]!.run.checkpoints.length }))
  expect(await monitor.repeat(input, async () => true, undefined, true)).toEqual(result)
  expect(state()?.status).toBe('cancelled')
  const revoked = await monitor.repeat(
    { ...input, head: 'c'.repeat(40) },
    async () => {
      await monitor.revoke('snapshot')
      return true
    },
    undefined,
    true
  )
  expect(revoked).toEqual({ reason: 'denied' })
  expect(list()).toHaveLength(2)
})

it('blockiert fehlende Ausführung, statt eine Aufgabe automatisch abzuschließen', async () => {
  const { monitor, list } = setup([])
  expect(await monitor.preview(version)).toEqual({ reason: 'unavailable' })
  expect(list()).toEqual([])
})

it('hält unbekannte Wirkungen auch nach Neustart an und erstellt eine unabhängige Abzweigung', async () => {
  const actor: WorkflowExecutor = { available: () => true, execute: async () => ({ value: { kind: 'unknown' } }) }
  const first = setup([actor])
  const { runId } = await first.start()
  await vi.waitFor(() => expect(first.state()?.status).toBe('blocked'))
  const { monitor, list } = setup([actor])
  const { runId: copy } = value(await monitor.control({ kind: 'fork', runId, sequence: 2 }))
  expect(copy).not.toBe(runId)
  expect(list()).toHaveLength(2)
  expect(list().every((item) => item.run.checkpoints.at(-1)?.state.status === 'blocked')).toBe(true)
})

it('merkt widerrufene Rechte als Blockade ohne einen Fehlerpfad oder Folgeschritt auszulösen', async () => {
  const execute = vi.fn<WorkflowExecutor['execute']>(async () => ({ value: { kind: 'ask', questionId: 'q' } }))
  const { monitor, start, state, list } = setup([{ available: () => true, execute }])
  const { runId } = await start()
  await vi.waitFor(() => expect(state()?.status).toBe('waiting'))
  const id = state()?.pending[0]?.invocationId ?? 0
  value(monitor.revoke('snapshot'))
  value(await monitor.control({ kind: 'answer', runId, sequence: 2, invocationId: id, questionId: 'q', answer: 'yes' }))
  await vi.waitFor(() => expect(state()?.status).toBe('blocked'))
  expect(list()[0]?.run.checkpoints.at(-1)?.blockedBy).toBe('denied')
  expect(execute).toHaveBeenCalledOnce()
})

it('übergibt einen vorbereiteten Arbeitsordner, pausiert und startet nach einem Stopp nichts nach', async () => {
  const seen: string[] = []
  const { monitor, start, state } = setup(
    [
      {
        available: () => true,
        async execute(input) {
          seen.push(input.cwd ?? '')
          return { value: { kind: 'ask', questionId: 'q' } }
        }
      }
    ],
    async () => ({ cwd: absolutePath('/tmp/project') })
  )
  const { runId } = await start()
  await vi.waitFor(() => expect(state()?.status).toBe('waiting'))
  expect(seen).toEqual(['/tmp/project'])
  value(await monitor.control({ kind: 'pause', runId, sequence: 2 }))
  expect(state()?.status).toBe('paused')
  value(await monitor.control({ kind: 'resume', runId, sequence: 3 }))
  value(await monitor.control({ kind: 'stop', runId, sequence: 4 }))
  expect(state()?.status).toBe('stopped')
  expect(seen).toHaveLength(1)
})

it('verbucht zwei gleichzeitig fertige Zweige und verlässt das Gateway genau einmal', async () => {
  const nodes: WorkflowDefinition['nodes'] = [
    ...definition.nodes,
    { ...box, id: 'split', kind: 'parallel' },
    { ...box, id: 'join', kind: 'parallel' }
  ]
  const paths = [
    ['s', 'split'],
    ['split', 'a'],
    ['split', 'b'],
    ['a', 'join'],
    ['b', 'join'],
    ['join', 'end']
  ] as const
  const seen: string[] = []
  let release: () => void = () => {}
  const complete = new Promise<void>((resolve) => {
    release = resolve
  })
  const actor: WorkflowExecutor = {
    available: () => true,
    async execute({ node }) {
      seen.push(node.id)
      if (seen.length === 2) release()
      await complete
      return { value: { kind: 'complete' } }
    }
  }
  const { start, list, state } = setup([actor], undefined, {
    ...definition,
    nodes,
    flows: paths.map(([sourceId, targetId], index) => ({ id: 'f' + index, sourceId, targetId }))
  })
  await start()
  await vi.waitFor(() => expect(state()?.status).toBe('completed'), { timeout: 5000 })
  expect(seen.sort()).toEqual(['a', 'b'])
  expect(list()[0]?.run.checkpoints.map((entry) => entry.kind)).toEqual(['start', 'complete', 'complete'])
})

it(
  'fordert Verbindung und Versand einzeln an und lässt eine unsichere Zustellung bis zum Abgleich stehen',
  { timeout: 15000 },
  async () => {
    const { port, requests } = fakeWorkflowHttp(202)
    const executor = createExternalExecutor(port, memoryFiles({}).hash.sha256OfText)
    const action = { kind: 'http', mode: 'request', method: 'POST', target: 'https://test.example/publish', body: '{}' }
    const published: WorkflowDefinition = {
      ...definition,
      nodes: [
        { ...box, id: 's', kind: 'start' },
        { ...box, id: 'b', kind: 'service', settings: { rights: 'full', action, completion: 'result' } },
        { ...box, id: 'end', kind: 'end' }
      ],
      flows: [
        { id: 'one', sourceId: 's', targetId: 'b' },
        { id: 'two', sourceId: 'b', targetId: 'end' }
      ]
    }
    const { monitor, start, state } = setup([executor], undefined, published)
    const { plan } = value(await monitor.preview(version))
    const keys = plan.permissions.filter((p) => p.right !== 'connection').map((p) => p.key)
    expect(await monitor.start({ plan, keys, values: {} })).toEqual({ reason: 'denied' })
    const { runId } = await start()
    await vi.waitFor(() => expect(state()?.status).toBe('waiting'))
    const pending = state()?.pending[0]
    if (!pending?.questionId) throw new Error('Bestätigung fehlt')
    expect(requests).toHaveLength(0)
    const reply = {
      kind: 'answer' as const,
      runId,
      sequence: 2,
      invocationId: pending.invocationId,
      questionId: pending.questionId,
      answer: 'confirm'
    }
    value(await monitor.control(reply))
    await vi.waitFor(() => expect(state()?.pending[0]?.status).toBe('unknown'))
    expect(await monitor.control(reply)).toHaveProperty('reason')
    expect(requests).toHaveLength(1)
  }
)

it('hält eine abgewiesene Fortsetzung als Frage offen und sendet den Prompt nicht erneut', async () => {
  const prompts: string[] = []
  let available = true
  const actor: WorkflowExecutor = {
    available: () => available,
    async execute({ command, node }) {
      if (node.id === 'b') return { value: { kind: 'complete' } }
      prompts.push(command.kind)
      return command.kind === 'execute' ? { value: { kind: 'ask', questionId: 'q' } } : { value: { kind: 'complete' } }
    }
  }
  const published: WorkflowDefinition = {
    ...definition,
    nodes: definition.nodes.map((n) =>
      n.id === 'a' ? { ...box, id: 'a', kind: 'prompt', settings: { completion: 'confirmation' } } : n
    )
  }
  const { monitor, start, list, state } = setup([actor], undefined, published)
  const { runId } = await start()
  await vi.waitFor(() => expect(state()?.status).toBe('waiting'))
  const pending = state()?.pending[0]
  if (!pending) throw new Error('Frage fehlt')
  available = false
  value(
    await monitor.control({
      kind: 'answer',
      runId,
      sequence: 2,
      invocationId: pending.invocationId,
      questionId: 'q',
      answer: 'privat'
    })
  )
  await vi.waitFor(() => expect(state()?.status).toBe('blocked'))
  expect(state()?.pending[0]).toMatchObject({ status: 'waiting', questionId: 'q' })
  expect(JSON.stringify(list())).not.toContain('privat')
  const id = state()?.pending[0]?.invocationId ?? 0
  expect(await monitor.control({ kind: 'retry', runId, sequence: 4, invocationId: id })).toHaveProperty('reason')
  available = true
  value(
    await monitor.control({ kind: 'answer', runId, sequence: 4, invocationId: id, questionId: 'q', answer: 'privat' })
  )
  await vi.waitFor(() => expect(state()?.status).toBe('completed'))
  expect(prompts).toEqual(['execute', 'resume'])
})
it('berücksichtigt lokale Schritte mit Nullkosten, unbekannte Ausführung bleibt gesperrt', async () => {
  const calls: string[] = []
  const actor: WorkflowExecutor = {
    available: () => true,
    async execute({ node }) {
      calls.push(node.id)
      return { value: { kind: 'complete' } }
    }
  }
  const { start, list, state } = setup([actor], undefined, {
    ...definition,
    settings: { budget: { cost: 0, tokens: 0 } }
  })
  await start()
  await vi.waitFor(() => expect(state()?.status).toBe('blocked'))
  expect(calls).toEqual(['a'])
  expect(list()[0]?.usage).toMatchObject([{ nodeId: 'a', estimate: { tokens: 0, cost: 0 } }])
  expect(list()[0]?.run.checkpoints.at(-1)?.blockedBy).toBe('budget')
})
it('behält bei Neustart und Abzweigung die ursprüngliche Freigabe zur Anzeige und zum Entzug', async () => {
  const actor: WorkflowExecutor = { available: () => true, execute: async () => ({ value: { kind: 'reject' } }) }
  const { monitor, start, list, state } = setup([actor])
  const { runId } = await start()
  await vi.waitFor(() => expect(state()?.status).toBe('rejected'))
  value(await monitor.control({ kind: 'fork', runId, sequence: 2 }))
  value(await monitor.control({ kind: 'restart', runId, sequence: 2 }))
  await vi.waitFor(() => expect(state()?.status).toBe('rejected'))
  expect(list().map((item) => item.run.approved?.file)).toEqual(['snapshot', 'snapshot', 'snapshot'])
})
