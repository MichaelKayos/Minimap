// Ein Workflow-Zweig wartet auf eine benannte Entscheidung (agent-driven-interactions/22, Q47) – mit dem lokalen
// Fake der Interaktionsseiten, ohne echte Hintergrundaufträge oder Sessions. Ablauf:
// start → split → [gate (wartet auf release-1) → next] ∥ [other] → end.
import { freeTickets } from '@tests/fakes/ticket-claims'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import {
  createRunMonitor,
  createWorkflowRuns,
  type WorkflowExecution,
  type WorkflowExecutor
} from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { createFakeDecisions, type FakeDecisions } from '@tests/fakes/workflow-decisions'
import { emptyListing } from '@tests/fakes/workflow-library'

const box = { x: 1, y: 1, width: 20, height: 30 }
const version = { id: 'def', version: '1' }
const environment = absolutePath('/projekt')
let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'decision-wait-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

function ok<T extends object>(result: T): Exclude<T, { reason: string }>
function ok(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}

function definition(wait: Record<string, unknown>, prep: boolean): WorkflowDefinition {
  const task = (id: string): WorkflowNode => ({ ...box, id, kind: 'human', settings: { completion: 'confirmation' } })
  const nodes: WorkflowNode[] = [
    { ...box, id: 'start', kind: 'start', settings: { trigger: { kind: 'manual' } } },
    { ...box, id: 'split', kind: 'parallel' },
    { ...box, id: 'gate', kind: 'human', settings: { completion: 'result', wait } },
    task('next'),
    task('other'),
    task('other2'),
    { ...box, id: 'end', kind: 'end' },
    ...(prep ? [{ ...box, id: 'prep', kind: 'human' as const, settings: { completion: 'result', outputs } }] : [])
  ]
  const pairs = [
    ['start', 'split'],
    ...(prep
      ? ([
          ['split', 'prep'],
          ['prep', 'gate']
        ] as const)
      : ([['split', 'gate']] as const)),
    ['split', 'other'],
    ['gate', 'next'],
    ['next', 'end'],
    ['other', 'other2'],
    ['other2', 'end']
  ] as const
  return {
    ...version,
    name: 'Freigabe',
    nodes,
    lanes: [],
    flows: pairs.map(([sourceId, targetId], index) => ({ id: 'f' + String(index), sourceId, targetId }))
  }
}

const gate = { kind: 'decision', interactionId: 'release-1', approve: ['yes'] }
const outputs = [{ name: 'id', type: 'string' }]

function setup(wait: Record<string, unknown> = gate, withPort = true, prep = false) {
  const document = {
    definition: definition(wait, prep),
    file: 'file',
    revision: 'one',
    metadata: { targetNamespace: 'test' }
  }
  const decisions: FakeDecisions = createFakeDecisions(String(environment))
  const ran: string[] = []
  const actor: WorkflowExecutor = {
    available: () => true,
    execute: vi.fn(async ({ node }: WorkflowExecution) => {
      ran.push(node.id)
      return { value: { kind: 'complete' as const, ...(node.id === 'prep' && { outputs: { id: 'release-1' } }) } }
    })
  }
  let owned = true
  const fresh = () =>
    createRunMonitor({
      claimTicket: freeTickets,
      data: jsonWorkflows(createAppData((name) => join(directory, name))),
      environment,
      library: { list: emptyListing, version: async () => document },
      executors: [actor],
      authority: () => ({ allowed: true, level: 'full', connected: true, fingerprint: 'allowed' }),
      changed: vi.fn(),
      owns: () => owned,
      decisions: () => (withPort ? decisions.port : undefined)
    })
  const monitor = fresh()
  const list = () => ok(monitor.list()).items
  const last = () => list()[0]?.run.checkpoints.at(-1)
  async function start() {
    const p = ok(await monitor.preview(version)).plan
    return ok(await monitor.start({ plan: p, keys: p.permissions.map((row) => row.key), values: {} }))
  }
  const gatePending = () => last()?.state.pending.find((p) => p.nodeId === 'gate')
  return { monitor, fresh, decisions, ran, list, last, start, gatePending, leave: () => void (owned = false) }
}

type Setup = ReturnType<typeof setup>

/** Die Antwort steht im Journal, die Fortsetzung lief nie: wie ein Absturz direkt nach dem Schreiben. */
function journalAnswer(
  runId: Awaited<ReturnType<Setup['start']>>['runId'],
  gatePending: Setup['gatePending'],
  last: Setup['last']
) {
  const pending = gatePending()
  const point = last()
  if (!pending?.questionId || !point) throw new Error('Frage fehlt')
  const journal = createWorkflowRuns(jsonWorkflows(createAppData((name) => join(directory, name))), environment)
  const { revision, invocationId, questionId } = pending
  ok(journal.apply({ kind: 'answer', runId, revision, invocationId, questionId, answer: 'released' }, point.sequence))
}

describe('Warten auf eine benannte Entscheidung', () => {
  it('übernimmt nach einem Projektwechsel während der Prüfung keine Freigabe', async () => {
    const { monitor, decisions, ran, start, gatePending, leave } = setup()
    await start()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('waiting'))
    await vi.waitFor(() => expect(ran).toEqual(['other', 'other2']))
    decisions.answer('yes')
    const port = decisions.port
    decisions.port = {
      async verdict(...args) {
        const result = await port.verdict(...args)
        leave()
        return result
      }
    }
    await monitor.tick()
    expect(gatePending()?.status).toBe('waiting')
    expect(ran).toEqual(['other', 'other2'])
  })

  it('lässt nur den betroffenen Zweig warten, der unabhängige läuft weiter', async () => {
    const { monitor, ran, start, gatePending, last } = setup()
    await start()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('waiting'))
    await vi.waitFor(() => expect(ran).toEqual(['other', 'other2']))
    expect(gatePending()?.questionId).toBe(JSON.stringify({ decision: true, interactionId: 'release-1' }))
    await monitor.tick()
    expect(ran).toEqual(['other', 'other2'])
    expect(last()?.state.status).toBe('waiting')
    expect(last()?.state.completed).toEqual(expect.arrayContaining(['other', 'other2']))
  })

  it.each([
    ['ausstehende Antwort', (_: FakeDecisions): void => undefined, 'waiting'],
    ['eigener Text', (d: FakeDecisions): void => d.custom('Ja, aber erst morgen'), 'waiting'],
    ['Übergabe an einen anderen Agenten', (d: FakeDecisions): void => d.handOver(), 'waiting'],
    ['Ablehnung', (d: FakeDecisions): void => d.decline(), 'rejected'],
    ['andere Option', (d: FakeDecisions): void => d.answer('no'), 'rejected'],
    ['Ablauf', (d: FakeDecisions): void => d.expire(), 'rejected'],
    ['Schließen', (d: FakeDecisions): void => d.close(), 'rejected']
  ] as const)('gibt bei %s nicht frei', async (_, change, status) => {
    const { monitor, decisions, ran, start, gatePending } = setup()
    await start()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('waiting'))
    change(decisions)
    for (let i = 0; i < 3; i++) await monitor.tick()
    await vi.waitFor(() => expect(gatePending()?.status).toBe(status))
    expect(ran).toEqual(['other', 'other2'])
  })

  it('nimmt keine Hand-Antwort im Monitor als Freigabe an', async () => {
    const { monitor, ran, start, gatePending, last } = setup()
    const { runId } = await start()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('waiting'))
    const pending = gatePending()
    if (!pending?.questionId) throw new Error('Frage fehlt')
    const answer = JSON.stringify({ questionId: pending.questionId, choice: 'accept', evidence: 'ok', values: {} })
    const manual = {
      kind: 'answer' as const,
      runId,
      sequence: last()?.sequence ?? 0,
      invocationId: pending.invocationId,
      questionId: pending.questionId,
      answer
    }
    await expect(monitor.control(manual)).resolves.toEqual({ reason: 'denied' })
    await expect(monitor.control({ ...manual, answer: 'released' })).resolves.toEqual({ reason: 'denied' })
    expect(ran).toEqual(['other', 'other2'])
  })

  it('startet ohne den Port der Interaktionsseiten nicht', async () => {
    const { monitor } = setup(gate, false)
    expect(await monitor.preview(version)).toEqual({ reason: 'unavailable' })
  })

  it('führt den nächsten Schritt nach Freigabe, Neustart und wiederholter Zustellung genau einmal aus', async () => {
    const { monitor, fresh, decisions, ran, start, gatePending, last } = setup()
    await start()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('waiting'))
    // Neustart vor der Antwort: Der Zweig wartet weiter, ohne erneut zu fragen.
    const restarted = fresh()
    await restarted.tick()
    expect(gatePending()?.status).toBe('waiting')
    decisions.answer('yes')
    // Zwei Fenster, derselbe Takt: Nur einer schreibt die Antwort ins Journal.
    await Promise.all([monitor.tick(), restarted.tick()])
    await vi.waitFor(() => expect(last()?.state.status).toBe('completed'))
    // Wiederholte Zustellung und weitere Neustarts finden keinen wartenden Aufruf mehr.
    for (let i = 0; i < 3; i++) {
      await fresh().tick()
      await monitor.tick()
    }
    expect(ran.filter((id) => id === 'next')).toEqual(['next'])
    expect(ran.filter((id) => id.startsWith('other'))).toEqual(['other', 'other2'])
    const answers = ok(monitor.list()).items[0]?.run.checkpoints.filter((point) => point.kind === 'answer')
    expect(answers).toHaveLength(1)
  })

  it('gleicht nach einem Absturz zwischen Antwort und Fortsetzung über die Entscheidung ab, ohne zu wiederholen', async () => {
    const { monitor, fresh, decisions, ran, start, gatePending, last } = setup()
    const { runId } = await start()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('waiting'))
    decisions.answer('yes')
    journalAnswer(runId, gatePending, last)
    const restarted = fresh()
    expect(last()?.state.status).toBe('blocked')
    const resumed = gatePending()
    expect(resumed?.status).toBe('unknown')
    const uncertain = {
      kind: 'reconcile' as const,
      runId,
      sequence: last()?.sequence ?? 0,
      invocationId: resumed?.invocationId ?? 0
    }
    // Von Hand „erledigt“ gäbe den Zweig ohne Entscheidung frei.
    await expect(restarted.control({ ...uncertain, outcome: 'completed' })).resolves.toEqual({ reason: 'denied' })
    await Promise.all([restarted.tick(), monitor.tick()])
    await vi.waitFor(() => expect(last()?.state.status).toBe('completed'))
    await fresh().tick()
    expect(ran.filter((id) => id === 'next')).toEqual(['next'])
    expect(last()?.kind).not.toBe('answer')
  })

  it('gleicht eine ungewisse Fortsetzung nach Ablehnung als fehlgeschlagen ab', async () => {
    const { fresh, decisions, ran, start, gatePending, last } = setup()
    const { runId } = await start()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('waiting'))
    journalAnswer(runId, gatePending, last)
    decisions.decline()
    const restarted = fresh()
    await restarted.tick()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('failed'))
    expect(ran).toEqual(['other', 'other2'])
  })

  it('gibt eine Freigabe vor dem Ablaufdatum frei, auch wenn der Takt erst danach kommt', async () => {
    const { monitor, decisions, ran, start, gatePending, last } = setup()
    await start()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('waiting'))
    decisions.answer('yes')
    decisions.expire()
    await monitor.tick()
    await vi.waitFor(() => expect(last()?.state.status).toBe('completed'))
    expect(ran).toContain('next')
  })

  it('lässt eine schon geltende Freigabe einen weiteren Lauf nicht freigeben, erst eine neue Antwort', async () => {
    const { monitor, decisions, ran, start, list } = setup()
    const { runId: first } = await start()
    const gateOf = (runId: string) =>
      list()
        .find((item) => item.run.runId === runId)
        ?.run.checkpoints.at(-1)
        ?.state.pending.find((p) => p.nodeId === 'gate')
    await vi.waitFor(() => expect(gateOf(first)?.status).toBe('waiting'))
    decisions.answer('yes')
    await monitor.tick()
    await vi.waitFor(() => expect(ran.filter((id) => id === 'next')).toHaveLength(1))
    // Zweiter Lauf mit derselben festen ID: Die alte Freigabe ist verbraucht.
    const { runId: second } = await start()
    await vi.waitFor(() => expect(gateOf(second)?.status).toBe('waiting'))
    for (let i = 0; i < 3; i++) await monitor.tick()
    expect(gateOf(second)?.status).toBe('waiting')
    expect(ran.filter((id) => id === 'next')).toHaveLength(1)
    decisions.correct('yes')
    await monitor.tick()
    await vi.waitFor(() => expect(ran.filter((id) => id === 'next')).toHaveLength(2))
  })

  it('löst die Interaktions-ID aus einem Wert eines früheren Schritts auf', async () => {
    const { decisions, monitor, ran, start, gatePending, last } = setup(
      { ...gate, interactionId: '{{prep.id}}' },
      true,
      true
    )
    await start()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('waiting'))
    expect(gatePending()?.questionId).toBe(JSON.stringify({ decision: true, interactionId: 'release-1' }))
    decisions.answer('yes')
    await monitor.tick()
    await vi.waitFor(() => expect(last()?.state.status).toBe('completed'))
    expect(ran.toSorted()).toEqual(['next', 'other', 'other2', 'prep'])
  })

  it('nimmt bei einer ID aus dem Lauf eine Freigabe an, die vor dem Erreichen des Schritts kam', async () => {
    const { decisions, monitor, ran, start, gatePending, last } = setup(
      { ...gate, interactionId: '{{prep.id}}' },
      true,
      true
    )
    decisions.answer('yes')
    await start()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('waiting'))
    await monitor.tick()
    await vi.waitFor(() => expect(last()?.state.status).toBe('completed'))
    expect(ran).toContain('next')
  })

  it('hält bei fester ID eine Freigabe zurück, die vor dem Erreichen des Schritts schon galt', async () => {
    const { decisions, monitor, ran, start, gatePending } = setup()
    decisions.answer('yes')
    await start()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('waiting'))
    for (let i = 0; i < 3; i++) await monitor.tick()
    expect(gatePending()?.status).toBe('waiting')
    expect(ran).not.toContain('next')
  })

  it('wartet nicht auf eine Entscheidung, deren ID der Lauf nicht kennt', async () => {
    const { ran, start, gatePending } = setup({ ...gate, interactionId: '{{missing.id}}' })
    await start()
    await vi.waitFor(() => expect(gatePending()?.status).toBe('failed'))
    expect(ran).toEqual(['other', 'other2'])
  })
})
