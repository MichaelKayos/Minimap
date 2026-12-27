import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { beforeEach, afterEach, it, expect, describe } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { APP_FILES } from '@src/main/ports/app-data'
import { createWorkflowRuns } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { failingAppData } from '@tests/fakes/app-data'

const box = { x: 0, y: 0, width: 20, height: 30 }
const def: WorkflowDefinition = {
  id: 'test',
  version: '1',
  name: 'Beispiel',
  nodes: [
    { ...box, id: 's', kind: 'start' },
    { ...box, id: 'job', kind: 'service', settings: { completion: 'result' } },
    { ...box, id: 'e', kind: 'end' }
  ],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'job' },
    { id: 'two', sourceId: 'job', targetId: 'e' }
  ],
  lanes: []
}
const env = absolutePath('/a')
let folder = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'workflow-journal-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))
const file = () => join(folder, APP_FILES.workflowRuns)
const data = () => jsonWorkflows(createAppData((name) => join(folder, name)))
const fresh = (environment = env) =>
  createWorkflowRuns(data(), environment, { now: () => 1000, containsSecret: (text) => text.includes('secret-value') })
function value<T extends object>(result: T): Exclude<T, { reason: string }>
function value(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}
function start() {
  const api = fresh()
  const result = value(api.start(def, 'r'))
  const cmd = result.commands[0]
  if (!cmd) throw new Error('Auftrag fehlt')
  return { api, ref: { runId: 'r', revision: cmd.revision, invocationId: cmd.invocationId }, result }
}

describe('Lokales Laufjournal', () => {
  it.each(['complete', 'ask', 'unknown'] as const)('verbraucht die Neustartquelle auch nach %s dauerhaft', (kind) => {
    const { api, ref } = start()
    value(api.apply({ ...ref, kind: 'complete' }, 1))
    value(api.restart('r', 2, 'next'))
    const command = { ...ref, runId: 'next' }
    value(api.apply(kind === 'ask' ? { ...command, kind, questionId: 'q' } : { ...command, kind }, 1))
    const restored = fresh()
    expect(restored.restart('r', 2, 'replay')).toEqual({ reason: 'duplicate' })
    expect(restored.get('replay')).toEqual({ reason: 'missing' })
    if (kind === 'complete') expect(value(restored.restart('next', 2, 'later')).commands).toHaveLength(1)
  })
  it('hält Fassung und Schritt vor dem Auftrag fest und verhindert konkurrierende Antworten', () => {
    const { api, ref, result } = start()
    const other = fresh()
    expect(value(other.get('r')).run).toEqual(result.run)
    result.run.definition.name = 'Geändert'
    expect(def.name).toBe('Beispiel')
    const event = { ...ref, kind: 'complete', outputs: { done: true } } as const
    const completed = value(api.apply(event, 1))
    expect(completed.run.definition.name).toBe('Beispiel')
    expect(completed.run.checkpoints).toMatchObject([
      { sequence: 1, kind: 'start', at: 1000 },
      { sequence: 2, kind: 'complete', state: { status: 'completed', values: { 'job.done': true } } }
    ])
    expect(other.apply(event, 1)).toEqual({ reason: 'conflict' })
    expect(other.start(def, 'r')).toEqual({ reason: 'exists' })
    expect(value(other.list()).runs).toEqual([completed.run])
    expect(value(fresh(absolutePath('/b')).list()).runs).toEqual([])
  })
  it('gleicht nach Neustart einen ungewissen Start ab und wiederholt ihn niemals selbst', () => {
    const { ref } = start()
    const restored = fresh()
    const recovery = value(restored.recover('r', 1))
    expect(recovery.commands).toEqual([])
    expect(recovery.run.checkpoints.at(-1)?.state).toMatchObject({
      status: 'blocked',
      pending: [{ status: 'unknown' }]
    })
    expect(value(restored.recover('r', 2)).run.checkpoints).toHaveLength(2)
    expect(restored.apply({ ...ref, kind: 'complete' }, 2)).toEqual({ reason: 'stale' })
    expect(restored.apply({ ...ref, kind: 'retry', safeToRepeat: true }, 2)).toEqual({ reason: 'unsafeRestart' })
    const done = value(restored.apply({ ...ref, kind: 'reconcile', outcome: 'completed' }, 2))
    expect(done.run.checkpoints.at(-1)?.state.status).toBe('completed')
  })
  it('merkt Entscheidungen und Korrelation ohne den Antworttext', () => {
    const { api, ref } = start()
    value(api.apply({ ...ref, kind: 'ask', questionId: 'q' }, 1))
    expect(value(fresh().recover('r', 2)).run.checkpoints).toHaveLength(2)
    const branch = value(api.fork('r', 2, 'branch'))
    expect(branch.run.checkpoints[0]?.state.pending[0]).toMatchObject({ status: 'unknown', runId: 'branch' })
    expect(api.apply({ ...ref, runId: 'branch', kind: 'answer', questionId: 'q', answer: 'No' }, 1)).toEqual({
      reason: 'stale'
    })
    const answer = value(api.apply({ ...ref, kind: 'answer', questionId: 'q', answer: 'Privater Text' }, 2))
    expect(answer.commands).toMatchObject([{ kind: 'resume', answer: 'Privater Text' }])
    expect(answer.run.checkpoints[2]).toMatchObject({ kind: 'answer', questionId: 'q' })
    expect(readFileSync(file(), 'utf8')).not.toContain('Privater Text')
  })
  it('trennt Wiederholung, Stopp, Neustart, Abzweigung und Abbruch', () => {
    const { api, ref } = start()
    const control = { runId: 'r', revision: 0 }
    value(api.apply({ ...control, kind: 'pause' }, 1))
    value(api.apply({ ...control, kind: 'resume' }, 2))
    value(api.apply({ ...ref, kind: 'fail' }, 3))
    const retried = value(api.apply({ ...ref, kind: 'retry', safeToRepeat: true }, 4))
    expect(retried.commands[0]?.invocationId).not.toBe(ref.invocationId)
    value(api.apply({ ...control, kind: 'stop' }, 5))
    expect(api.restart('r', 6, 'new')).toEqual({ reason: 'unsafeRestart' })
    const branch = value(api.fork('r', 4, 'branch'))
    expect(branch.run).toMatchObject({ runId: 'branch', source: { runId: 'r', sequence: 4 } })
    expect(branch.commands).toEqual([])
    value(api.apply({ runId: 'branch', revision: 0, kind: 'cancel' }, 1))
    const freshRun = value(api.restart('branch', 2, 'new'))
    expect(freshRun.commands[0]?.runId).toBe('new')
    expect(freshRun.run.checkpoints[0]?.kind).toBe('restart')
    expect(value(api.fork('r', 1, 'copy')).run.checkpoints[0]?.state.pending[0]?.status).toBe('unknown')
    expect(value(api.get('r')).run.checkpoints.at(-1)?.state.status).toBe('stopped')
  })
  it('lehnt sensible Eingaben, verschachtelte Zugangsdaten und Ausgaben ab', () => {
    const api = fresh()
    expect(api.start(def, 'r', { values: { 'start.password': 'pass' } })).toEqual({ reason: 'sensitive' })
    expect(api.start({ ...def, settings: { http: { headers: { Authorization: 'value' } } } }, 'r')).toEqual({
      reason: 'sensitive'
    })
    expect(api.start({ ...def, settings: { prompt: 'bearer secret-value' } }, 'r')).toEqual({ reason: 'sensitive' })
    expect(api.start({ ...def, settings: { headers: [{ name: 'Authorization', value: 'abc' }] } }, 'r')).toEqual({
      reason: 'sensitive'
    })
    const { ref } = start()
    expect(api.apply({ ...ref, kind: 'complete', outputs: { message: 'secret-value' } }, 1)).toEqual({
      reason: 'sensitive'
    })
    expect(value(api.get('r')).run.checkpoints).toHaveLength(1)
    expect(readFileSync(file(), 'utf8')).not.toContain('secret-value')
  })
  it('weist einen widersprüchlichen Prüfpunkt zurück und erhält die Datei', () => {
    start()
    const invalid = readFileSync(file(), 'utf8').replace('"workflowId": "test"', '"workflowId": "other"')
    writeFileSync(file(), invalid)
    expect(fresh().recover('r', 1)).toEqual({ reason: 'corrupt' })
    expect(readFileSync(file(), 'utf8')).toBe(invalid)
  })
  it('gibt ohne gespeicherten Prüfpunkt keinen Auftrag heraus', () => {
    const blocked = createWorkflowRuns(jsonWorkflows(failingAppData({ write: 'unsupported-version' })), env)
    expect(blocked.start(def, 'r')).toEqual({ reason: 'unavailable' })
    const broken = createWorkflowRuns(jsonWorkflows(failingAppData({ write: 'io' })), env)
    expect(broken.start(def, 'r')).toEqual({ reason: 'unavailable' })
  })
  it.each(['{', '{"version":99}', '{"runs":[{}]}'])(
    'ersetzt ein beschädigtes oder neueres Journal nicht',
    (content) => {
      writeFileSync(file(), content)
      expect(fresh().start(def, 'r')).toHaveProperty('reason')
      expect(readFileSync(file(), 'utf8')).toBe(content)
    }
  )
})

it.each(['accept', 'reject', 'revise'] as const)(
  'merkt die geprüfte Wahl %s mit ihrem Grund und weist ein Geheimnis darin ab (workflows/65)',
  (choice) => {
    const api = fresh()
    const doc: WorkflowDefinition = {
      ...def,
      nodes: [...def.nodes, { ...box, id: 'review', kind: 'human', settings: { completion: 'confirmation' } }],
      flows: [
        { id: 'one', sourceId: 's', targetId: 'job' },
        { id: 'two', sourceId: 'job', targetId: 'review' },
        { id: 'three', sourceId: 'review', targetId: 'e' }
      ]
    }
    const start = value(api.start(doc, 'r')).commands[0]
    if (!start) throw new Error('Auftrag fehlt')
    const review = value(api.apply({ ...start, kind: 'complete' }, 1)).commands[0]
    if (!review) throw new Error('Prüfung fehlt')
    const questionId = JSON.stringify({ runId: 'r', nodeId: 'review', revision: 0, invocationId: review.invocationId })
    value(api.apply({ ...review, kind: 'ask', questionId }, 2))
    const answer = (evidence: string) => JSON.stringify({ choice, questionId, targetId: 'job', evidence, values: {} })
    const reply = { ...review, kind: 'answer', questionId } as const
    for (const secret of ['Zugang secret-value', 'Authorization: Bearer abcdefghijklmnop1234567890'])
      expect(api.apply({ ...reply, answer: answer(secret) }, 3)).toEqual({ reason: 'sensitive' })
    expect(value(fresh().get('r')).run.checkpoints).toHaveLength(3)
    value(api.apply({ ...reply, answer: answer('Protokoll geprüft') }, 3))
    const point = value(fresh().get('r')).run.checkpoints[3]
    expect(point?.decision).toBe(choice)
    expect(point?.targetId).toBe(choice === 'revise' ? 'job' : undefined)
    expect(point).toMatchObject({ evidence: 'Protokoll geprüft', at: 1000 })
    expect(readFileSync(file(), 'utf8')).not.toContain('secret-value')
  }
)

it('liest eine gespeicherte Freigabe mit der alten Stufe `edit` als `workspace` (cli-aufrufe/28, Q10)', () => {
  start()
  const stored = JSON.parse(readFileSync(file(), 'utf8')) as { runs: { run: Record<string, unknown> }[] }
  const permission = { key: 'k', right: 'prompt', target: 'new', level: 'edit', nodeIds: ['job'], selected: false }
  stored.runs[0]!.run['approved'] = { id: 'test', version: '1', file: 'f', permissions: [permission] }
  writeFileSync(file(), JSON.stringify(stored))
  const read = value(fresh().get('r'))
  expect(read.run).toMatchObject({ approved: { permissions: [{ level: 'workspace' }] } })
})
