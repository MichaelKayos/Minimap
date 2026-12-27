import { freeTickets } from '@tests/fakes/ticket-claims'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAppData } from '@src/main/adapters/app-data'
import {
  createRunMonitor,
  createInteractiveExecutor,
  createServiceExecutor,
  type PrepareWorkspace
} from '@src/main/workflows'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { absolutePath } from '@src/shared/brands'
import { targets } from '@src/shared/provider-settings'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakePage } from '@tests/fakes/connection'
import { sid } from '@tests/fakes/session-id'
import type { SetupShell } from '@src/main/ports/setup-shell'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { emptyListing } from '@tests/fakes/workflow-library'

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'actors-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))
const box = { x: 0, y: 0, width: 40, height: 40 }
function build(id: string, task: WorkflowNode): WorkflowDefinition {
  return {
    id,
    name: id,
    version: 'v1',
    lanes: [],
    nodes: [{ ...box, id: 'start', kind: 'start' }, task, { ...box, id: 'end', kind: 'end' }],
    flows: [
      { id: 'in', sourceId: 'start', targetId: task.id },
      { id: 'out', sourceId: task.id, targetId: 'end' }
    ]
  }
}
function ok<T extends object>(result: T): Exclude<T, { reason: string }>
function ok(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}
function setup(
  pin = 'child.published.bpmn',
  abortDuringCheck = false,
  custom?: WorkflowDefinition,
  prepareWorkspace?: PrepareWorkspace
) {
  const child =
    custom ?? build('child', { ...box, id: 'review', kind: 'human', settings: { completion: 'confirmation' } })
  const parent = build('parent', {
    ...box,
    id: 'call',
    kind: 'call',
    calledWorkflowId: 'child',
    calledVersion: 'v1',
    settings: { calledFile: pin }
  })
  const send = vi.fn<Parameters<typeof createInteractiveExecutor>[0]['send']>().mockResolvedValue({ reason: 'fail' })
  const interactive = createInteractiveExecutor({
    send,
    text: catalogueTexts('de'),
    agentFor: () => targets.background
  })
  const files = memoryFiles({})
  const shell = vi.fn<SetupShell['run']>(async () => ({ reason: 'failed' as const }))
  const service = createServiceExecutor({
    files,
    shell: { run: shell },
    workflow: async (input) => {
      if (!input.callChild) return { kind: 'reject' }
      if (!abortDuringCheck) return input.callChild(input)
      const controller = new AbortController()
      return input.callChild({
        ...input,
        signal: controller.signal,
        stillAllowed: async () => {
          controller.abort()
          return true
        }
      })
    }
  })
  const monitor = createRunMonitor({
    claimTicket: freeTickets,
    data: jsonWorkflows(createAppData((name) => join(directory, name))),
    environment: absolutePath('/a'),
    library: {
      list: emptyListing,
      version: async ({ id }) => ({
        file: id + '.published.bpmn',
        definition: id === 'child' ? child : parent,
        revision: 'one',
        metadata: { targetNamespace: 'test' }
      })
    },
    authority: () => ({ allowed: true, level: 'full', connected: true }),
    executors: [interactive, service],
    prepareWorkspace,
    changed: () => {}
  })
  const all = () => ok(monitor.list()).items.map((item) => item.run)
  function last(runId: string) {
    const point = all()
      .find((r) => r.runId === runId)
      ?.checkpoints.at(-1)
    if (!point) throw new Error('Fehlender Prüfpunkt')
    return point
  }
  async function start(id: string, page?: Page) {
    const { plan } = ok(await monitor.preview({ id, version: 'v1' }))
    return ok(await monitor.start({ plan, keys: plan.permissions.map((p) => p.key), values: {} }, page)).runId
  }
  async function answer(runId: string) {
    await vi.waitFor(() => expect(last(runId).state.status).toBe('waiting'), { timeout: 5000 })
    const point = last(runId)
    const pending = point.state.pending[0]
    if (!pending?.questionId) throw new Error('Fehlende Frage')
    const { questionId, invocationId } = pending
    const answer = JSON.stringify({ questionId, choice: 'accept', evidence: 'Prüfung', values: {} })
    ok(await monitor.control({ kind: 'answer', runId, sequence: point.sequence, questionId, invocationId, answer }))
    await vi.waitFor(() => expect(last(runId).state.status).toBe('completed'), { timeout: 5000 })
  }
  return { start, last, answer, all, monitor, files, shell, send }
}

it.each([
  ['belegter Arbeitskopie', 'checkout-busy'],
  ['abgemeldetem Konto', 'signed-out']
] as const)('hält bei %s zurück und stellt erst nach erneutem Versuch zu', async (_name, reason) => {
  const job = build('child', {
    ...box,
    id: 'job',
    kind: 'prompt',
    settings: { completion: 'confirmation', rights: 'full', session: 'selected', sessionName: 'abc', prompt: 'Prüfe' }
  })
  const { monitor, send, start, last } = setup(undefined, false, job)
  send.mockResolvedValueOnce({ reason }).mockResolvedValueOnce({ sessionId: sid('abc') })
  const page = fakePage(1)
  const runId = await start('child', page)
  await vi.waitFor(() => expect(last(runId).state.status).toBe('blocked'), { timeout: 5000 })
  const point = last(runId)
  expect([point.blockedBy, send.mock.calls.length]).toEqual([reason, 1])
  ok(
    await monitor.control(
      { kind: 'retry', runId, sequence: point.sequence, invocationId: point.state.pending[0]!.invocationId },
      page
    )
  )
  await vi.waitFor(() => expect(last(runId).state.status).toBe('waiting'), { timeout: 5000 })
  expect(send).toHaveBeenCalledTimes(2)
  expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ target: 'selected:abc' }))
})

function delayedCommand() {
  const job = build('child', {
    ...box,
    id: 'job',
    kind: 'service',
    settings: { completion: 'result', rights: 'full', action: { kind: 'command', target: 'build' } }
  })
  const actors = setup(undefined, false, job)
  let release = () => {}
  const exit = new Promise<void>((resolve) => {
    release = resolve
  })
  const delay = async () => {
    await exit
    return { exitCode: 0 }
  }
  actors.shell.mockResolvedValue({ exitCode: 0 })
  return { ...actors, delay, release }
}

it.each([
  ['stop', false],
  ['cancel', false],
  ['stop', true],
  ['cancel', true]
] as const)(
  'wartet nach %s in beiden Fenstern auf das Prozessende und den Abgleich (Teilprozess: %s)',
  async (kind, nested) => {
    const { start, all, last, monitor, shell, delay, release } = delayedCommand()
    if (nested) {
      const granted = await start('child')
      await vi.waitFor(() => expect(last(granted).state.status).toBe('completed'))
      shell.mockClear()
    }
    const first = fakePage(1)
    const second = fakePage(2)
    shell.mockImplementationOnce(delay)
    const root = await start(nested ? 'parent' : 'child')
    await vi.waitFor(() => expect(shell).toHaveBeenCalledOnce())
    const command = all().find((item) => item.source?.runId === root)?.runId ?? root
    expect(command !== root).toBe(nested)
    const ref = (runId: string) => ({ runId, sequence: last(runId).sequence })
    const reconcile = async (id: string) => {
      const pending = last(id).state.pending[0]
      if (!pending) throw new Error('Auftrag fehlt')
      return await monitor.control(
        { ...ref(id), kind: 'reconcile', invocationId: pending.invocationId, outcome: 'failed' },
        second
      )
    }
    const restart = () => monitor.control({ ...ref(root), kind: 'restart' }, second)
    ok(await monitor.control({ ...ref(root), kind }, first))
    expect(shell.mock.calls[0]?.[1].signal?.aborted).toBe(true)
    try {
      expect.soft(await reconcile(command)).toEqual({ reason: 'effectPending' })
      if (nested) expect.soft(await reconcile(root)).toEqual({ reason: 'effectPending' })
      expect.soft(await restart()).toEqual({ reason: 'effectPending' })
      expect
        .soft(await monitor.control({ ...ref(root), kind: 'compensate', targetId: 'undo' }, second))
        .toEqual({ reason: 'effectPending' })
      await new Promise<void>((resolve) => setImmediate(resolve))
      expect(await restart()).toEqual({ reason: 'effectPending' })
      expect(shell).toHaveBeenCalledOnce()
    } finally {
      release()
    }
    await new Promise<void>((resolve) => setImmediate(resolve))
    expect(await restart()).toEqual({ reason: 'unsafeRestart' })
    ok(await reconcile(command))
    if (nested) ok(await reconcile(root))
    const next = ok(await restart()).runId
    expect(await monitor.control({ ...ref(root), kind: 'restart' }, first)).toEqual({ reason: 'duplicate' })
    expect(next).not.toBe(root)
    await vi.waitFor(() => expect(last(next).state.status).toBe('completed'))
    expect(await monitor.control({ ...ref(root), kind: 'restart' }, first)).toEqual({ reason: 'duplicate' })
    expect(shell).toHaveBeenCalledTimes(2)
    expect(last(root).kind).toBe('reconcile')
  },
  15000
)
it('wartet auch nach Zeitablauf auf das Ende, ohne einen unabhängigen Neustart zu sperren', async () => {
  const { start, last, monitor, shell, delay, release } = delayedCommand()
  vi.useFakeTimers()
  try {
    const independent = await start('child')
    await vi.advanceTimersByTimeAsync(1)
    expect(last(independent).state.status).toBe('completed')
    shell.mockImplementationOnce(delay)
    const runId = await start('child')
    await vi.advanceTimersByTimeAsync(60001)
    expect(shell.mock.calls[1]?.[1].signal?.aborted).toBe(true)
    ok(await monitor.control({ kind: 'stop', runId, sequence: last(runId).sequence }))
    const restart = (id: string) => monitor.control({ kind: 'restart', runId: id, sequence: last(id).sequence })
    expect(await restart(runId)).toEqual({ reason: 'effectPending' })
    const next = ok(await restart(independent)).runId
    await vi.advanceTimersByTimeAsync(1)
    expect(last(next).state.status).toBe('completed')
    release()
    await vi.advanceTimersByTimeAsync(1)
    expect(await restart(runId)).toEqual({ reason: 'unsafeRestart' })
  } finally {
    release()
    vi.useRealTimers()
  }
}, 10000)
it('schließt den Aufruf erst nach der ausdrücklichen Abnahme im angehefteten Teilprozess ab', async () => {
  const { start, answer, last, all } = setup()
  await answer(await start('child'))
  const parent = await start('parent')
  await vi.waitFor(() => expect(all()).toHaveLength(3), { timeout: 5000 })
  const child = all().find((r) => r.source?.runId === parent)
  if (!child) throw new Error('Fehlender Aufruf')
  expect(last(parent).state.status).toBe('running')
  await answer(child.runId)
  await vi.waitFor(() => expect(last(parent).state.status).toBe('completed'), { timeout: 5000 })
}, 15000)
it('vererbt die Freigabe des Elternlaufs nicht an den Teilprozess', async () => {
  const { monitor, all } = setup()
  const { plan, calls } = ok(await monitor.preview({ id: 'parent', version: 'v1' }))
  expect(calls).toMatchObject([{ plan: { id: 'child' }, granted: false }])
  const keys = plan.permissions.map((p) => p.key)
  expect(await monitor.start({ plan, keys, values: {} })).toEqual({ reason: 'denied', workflow: 'child' })
  expect(all()).toHaveLength(0)
  // Auch der eigene Teil bleibt ungenehmigt: alles oder nichts.
  expect(ok(await monitor.preview({ id: 'child', version: 'v1' })).calls).toEqual([])
  expect(ok(await monitor.preview({ id: 'parent', version: 'v1' })).calls[0]?.granted).toBe(false)
})
it('verweigert den Wechsel der angehefteten Fassung trotz bestehender Freigabe', async () => {
  const { start, answer, last, all } = setup('other.published.bpmn')
  await answer(await start('child'))
  const id = await start('parent')
  await vi.waitFor(() => expect(last(id).state.status).toBe('rejected'), { timeout: 5000 })
  expect(all()).toHaveLength(2)
}, 10000)

it('bricht den wartenden Teilprozess mit dem Elternlauf ab', async () => {
  const { monitor, start, answer, all, last } = setup()
  await answer(await start('child'))
  const parent = await start('parent')
  await vi.waitFor(() => expect(all()).toHaveLength(3), { timeout: 5000 })
  const child = all().find((r) => r.source?.runId === parent)
  if (!child) throw new Error('Teilprozess fehlt')
  await vi.waitFor(() => expect(last(child.runId).state.status).toBe('waiting'))
  ok(await monitor.control({ kind: 'cancel', runId: parent, sequence: last(parent).sequence }))
  await vi.waitFor(() => expect(last(child.runId).state.status).toBe('cancelled'))
  expect(
    await monitor.control({ kind: 'resume', runId: child.runId, sequence: last(child.runId).sequence })
  ).toHaveProperty('reason')
}, 10000)

it('verhindert einen verspäteten Start bei Abbruch während der letzten Rechteprüfung', async () => {
  const { start, answer, all, last } = setup(undefined, true)
  await answer(await start('child'))
  const parent = await start('parent')
  await vi.waitFor(() => expect(last(parent).state.status).toBe('rejected'))
  expect(all()).toHaveLength(2)
}, 10000)

function cancelModel() {
  const service = (id: string, target: string, compensates?: string): WorkflowNode => ({
    ...box,
    id,
    kind: 'service',
    settings: { rights: 'edit', completion: 'result', action: { kind: 'file', target, text: 'test', compensates } }
  })
  const nodes: WorkflowNode[] = [
    { ...box, id: 'start', kind: 'start' },
    service('first', 'one.txt'),
    { ...box, id: 'review', kind: 'human', settings: { completion: 'confirmation' } },
    service('undo', 'two.txt', 'first'),
    service('after', 'after.txt'),
    { ...box, id: 'end', kind: 'end' }
  ]
  return {
    id: 'child',
    name: 'Test',
    version: 'v1',
    lanes: [],
    nodes,
    flows: nodes.slice(1).map((node, i) => ({ id: 'f' + i, sourceId: nodes[i]?.id ?? '', targetId: node.id }))
  }
}
it('fordert nach dem Abbruch zuerst Abgleich und danach die gesonderte Zustimmung zur Rücknahme', async () => {
  const { monitor, start, last, files } = setup(undefined, false, cancelModel())
  const runId = await start('child')
  await vi.waitFor(() => expect(last(runId).state.status).toBe('waiting'), { timeout: 5000 })
  const ref = () => ({ runId, sequence: last(runId).sequence })
  const pending = last(runId).state.pending[0]
  if (!pending) throw new Error('Frage fehlt')
  ok(await monitor.control({ kind: 'cancel', ...ref() }))
  expect(await monitor.control({ kind: 'compensate', targetId: 'undo', ...ref() })).toHaveProperty('reason')
  ok(await monitor.control({ kind: 'reconcile', invocationId: pending.invocationId, outcome: 'failed', ...ref() }))
  expect(await monitor.control({ kind: 'compensate', targetId: 'after', ...ref() })).toHaveProperty('reason')
  ok(await monitor.control({ kind: 'compensate', targetId: 'undo', ...ref() }))
  await vi.waitFor(() => expect(last(runId).state.status).toBe('waiting'), { timeout: 5000 })
  expect(files.contents().has('two.txt')).toBe(false)
  const question = last(runId).state.pending[0]
  if (!question?.questionId) throw new Error('Freigabe fehlt')
  ok(
    await monitor.control({
      kind: 'answer',
      invocationId: question.invocationId,
      questionId: question.questionId,
      answer: 'confirm',
      ...ref()
    })
  )
  await vi.waitFor(() => expect(last(runId).state.status).toBe('cancelled'), { timeout: 5000 })
  expect(files.contents().has('two.txt')).toBe(true)
  expect(files.contents().has('after.txt')).toBe(false)
  expect(await monitor.control({ kind: 'compensate', targetId: 'undo', ...ref() })).toHaveProperty('reason')
}, 15000)

it('startet eine konfigurierte Rücknahme bei entzogenem Recht nicht', async () => {
  const { monitor, start, last, files } = setup(undefined, false, cancelModel())
  const runId = await start('child')
  await vi.waitFor(() => expect(last(runId).state.status).toBe('waiting'), { timeout: 5000 })
  const pending = last(runId).state.pending[0]
  if (!pending) throw new Error('Frage fehlt')
  const ref = () => ({ runId, sequence: last(runId).sequence })
  ok(await monitor.control({ kind: 'cancel', ...ref() }))
  ok(await monitor.control({ kind: 'reconcile', invocationId: pending.invocationId, outcome: 'failed', ...ref() }))
  ok(monitor.revoke('child.published.bpmn'))
  ok(await monitor.control({ kind: 'compensate', targetId: 'undo', ...ref() }))
  await vi.waitFor(() => expect(last(runId).blockedBy).toBe('denied'), { timeout: 5000 })
  expect(files.contents().has('two.txt')).toBe(false)
}, 10000)

it('beendet nach einem unklaren Teilzweig auch die noch offene parallele Frage', async () => {
  const nodes: WorkflowNode[] = [
    { ...box, id: 'start', kind: 'start' },
    { ...box, id: 'split', kind: 'parallel' },
    { ...box, id: 'review', kind: 'human', settings: { completion: 'confirmation' } },
    {
      ...box,
      id: 'job',
      kind: 'service',
      settings: { completion: 'result', rights: 'full', action: { kind: 'command', target: 'build' } }
    },
    { ...box, id: 'end', kind: 'end' }
  ]
  const pairs = [
    ['start', 'split'],
    ['split', 'review'],
    ['split', 'job'],
    ['review', 'end'],
    ['job', 'end']
  ] as const
  const child: WorkflowDefinition = {
    id: 'child',
    name: 'Kind',
    version: 'v1',
    nodes,
    lanes: [],
    flows: pairs.map(([sourceId, targetId], index) => ({ id: 'f' + index, sourceId, targetId }))
  }
  const { start, monitor, all, last } = setup(undefined, false, child)
  const independent = await start('child')
  await vi.waitFor(() => expect(last(independent).state.status).toBe('blocked'), { timeout: 5000 })
  const parent = await start('parent')
  await vi.waitFor(() => expect(all().some((item) => item.source?.runId === parent)).toBe(true), { timeout: 5000 })
  const linked = all().find((item) => item.source?.runId === parent)
  if (!linked) throw new Error('Aufruf fehlt')
  await vi.waitFor(() => expect(last(linked.runId).state.status).toBe('blocked'), { timeout: 5000 })
  // Der Teillauf lässt sich noch abgleichen; bis dahin wartet der Elternlauf.
  expect(last(parent).state.status).toBe('running')
  await vi.waitFor(() => expect(last(linked.runId).state.pending.some((p) => p.status === 'waiting')).toBe(true), {
    timeout: 5000
  })
  ok(await monitor.control({ kind: 'cancel', runId: parent, sequence: last(parent).sequence }))
  expect(last(linked.runId).state.status).toBe('cancelled')
  expect(last(independent).state.status).toBe('blocked')
}, 20000)

it('stoppt während der Arbeitsordnerprüfung und lässt danach keine neue Wirkung zu', async () => {
  let release: () => void = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let active: AbortSignal | undefined
  const checked = vi.fn()
  const { start, answer, all, monitor, last } = setup(undefined, false, undefined, async (input) => {
    if (input.run.source) {
      active = input.signal
      await gate
      checked(await input.stillAllowed?.())
    }
    return { cwd: input.environment }
  })
  await answer(await start('child'))
  const parent = await start('parent')
  await vi.waitFor(() => expect(active).toBeDefined(), { timeout: 5000 })
  const child = all().find((r) => r.source?.runId === parent)
  if (!child) throw new Error('Aufruf fehlt')
  ok(await monitor.control({ kind: 'stop', runId: parent, sequence: last(parent).sequence }))
  release()
  await vi.waitFor(() => expect(checked).toHaveBeenCalledWith(false), { timeout: 5000 })
  expect(active?.aborted).toBe(true)
  expect(last(child.runId).state.status).toBe('stopped')
  expect(last(child.runId).sequence).toBe(2)
}, 15000)
