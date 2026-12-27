import { freeTickets } from '@tests/fakes/ticket-claims'
import { createActivityLedger } from '@src/shared/registration'
import { jsonBoardConfig } from '@src/main/adapters/app-data/board-config'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { routeWorkflowRuns } from '@src/main/ipc/routes/workflow-runs'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { WindowRegistry } from '@src/main/ports/window-registry'
import type { WorkflowDecisions } from '@src/main/ports/workflow-decisions'
import type { Disposable } from '@src/main/ports/disposable'
import { createWorkflowLibrary, type WorkflowExecutor } from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import { workflowRuns } from '@src/shared/contract/workflow-runs'
import type { PullRequestFacts } from '@src/main/ports/pull-request-facts'
import { pull } from '@tests/fakes/watched-pulls'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { routeHarness } from '@tests/support/route-harness'
import { fakePage } from '@tests/fakes/connection'
import { memoryFiles } from '@tests/fakes/memory-files'

let folder = ''
let bound: Disposable | undefined
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'runs-ipc-'))
})
afterEach(() => {
  bound?.dispose()
  bound = undefined
  rmSync(folder, { recursive: true, force: true })
})
function checked<T extends object>(result: T): Exclude<T, { reason: string }>
function checked(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}
function windows() {
  const sender = fakePage(10)
  const peer = fakePage(11)
  const other = fakePage(12)
  const root = { name: 'Projekt', path: absolutePath('/projekt') }
  const foreign = { name: 'Andere', path: absolutePath('/andere') }
  const pages = [
    { environment: root, page: sender },
    { environment: root, page: peer },
    { environment: foreign, page: other }
  ]
  const registry: WindowRegistry = {
    environmentOf: ({ id }) => pages.find((item) => item.page.id === id)?.environment ?? null,
    environmentPages: () => pages,
    pages: () => pages.map((item) => item.page),
    startPage: () => null,
    focusedPage: () => sender,
    focusPage: vi.fn(),
    pageShown: () => true,
    windowPresence: () => ({ visible: true, minimized: false, focused: true }),
    reportView: vi.fn(),
    answerSteering: vi.fn(),
    closePage: vi.fn(),
    setProgress: vi.fn(),
    showAttention: vi.fn()
  }
  function switchProject() {
    const current = pages.find((entry) => entry.page === sender)
    if (current) current.environment = foreign
  }
  return { sender, peer, other, root, registry, switchProject }
}
const box = { x: 0, y: 0, width: 40, height: 30 }
async function bind(
  kind: 'human' | 'prompt' | 'wait' | 'decision',
  decisions?: WorkflowDecisions,
  facts?: { completion: object; port: PullRequestFacts },
  start?: Record<string, unknown>
) {
  const { root, registry, sender, peer, other, switchProject } = windows()
  const files = memoryFiles({ '.minimap/workflows/README.md': 'Test' })
  const docs = createWorkflowLibrary(files, root.path)
  const definition: WorkflowDefinition = {
    id: 'review',
    name: 'Review',
    settings: facts ? {} : { budget: { cost: 1, tokens: 10 } },
    lanes: [],
    nodes: [
      { ...box, id: 'start', kind: 'start', ...(start && { settings: start }) },
      kind === 'wait' || kind === 'decision'
        ? {
            ...box,
            id: 'reviewer',
            kind: 'human',
            settings: {
              completion: 'result',
              wait:
                kind === 'wait'
                  ? { kind: 'timer', minutes: 1 }
                  : { kind: 'decision', interactionId: 'release-1', approve: ['yes'] }
            }
          }
        : {
            ...box,
            id: 'reviewer',
            kind,
            settings: { completion: facts?.completion ?? 'confirmation', prompt: 'Prüfen' }
          },
      { ...box, id: 'end', kind: 'end' }
    ],
    flows: [
      { id: 'one', sourceId: 'start', targetId: 'reviewer' },
      { id: 'two', sourceId: 'reviewer', targetId: 'end' }
    ]
  }
  const draft = checked(await docs.create({ file: 'Review.bpmn', definition }))
  const published = checked(await docs.publish({ file: draft.file, revision: draft.revision, version: 'v1' }))
  const execute = vi.fn<WorkflowExecutor['execute']>(async () => ({
    value: { kind: 'complete' },
    measured: { cost: 0.1, tokens: 2 }
  }))
  const authority = { allowed: true, connected: true, level: 'workspace' as const }
  const activity = createActivityLedger()
  const { call } = routeHarness<Page>((router) => {
    const data = createAppData((name) => join(folder, name))
    bound = routeWorkflowRuns(router, {
      claimTicket: freeTickets,
      trackActivity: activity.start,
      boardConfig: jsonBoardConfig(data),
      registry,
      files,
      workflows: jsonWorkflows(data),
      git: { workflow: { head: async () => ({ reason: 'failed' }) } },
      workflowActors:
        kind === 'wait' ? undefined : { executors: [{ available: () => true, execute }], authority: () => authority },
      contributions: {
        workflowDecisions: () => decisions,
        pullRequestFacts: () => facts?.port,
        pullRequestClaims: () => undefined
      }
    })
  })
  const source = { id: definition.id, version: 'v1', file: published.file }
  return { call, sender, peer, other, execute, authority, switchProject, source, registry, activity, root }
}
async function setup(kind: 'human' | 'prompt' = 'human') {
  const { call, sender, peer, other, execute, authority, switchProject, source } = await bind(kind)
  const { plan } = checked(await call(workflowRuns.preview, source, sender))
  const input = { plan, keys: plan.permissions.map((p) => p.key), values: {} }
  const items = async (page: Page = peer) => checked(await call(workflowRuns.list, undefined, page)).items
  const last = async () => (await items())[0]?.run.checkpoints.at(-1)
  return { call, sender, peer, other, execute, authority, input, items, last, switchProject }
}

it('teilt einen Monitor je Projekt, trennt fremde Fenster und meldet gemessene lokale Kosten', async () => {
  const { call, sender, peer, other, execute, input, items, last } = await setup()
  await expect(call(workflowRuns.list, undefined, fakePage(99))).rejects.toMatchObject({ failure: { kind: 'gone' } })
  expect(await call(workflowRuns.start, { ...input, keys: [] }, sender)).toEqual({ reason: 'denied' })
  expect(execute).not.toHaveBeenCalled()
  const { runId } = checked(await call(workflowRuns.start, input, sender))
  await vi.waitFor(async () => expect((await last())?.state.status).toBe('completed'), { timeout: 5000 })
  expect(execute).toHaveBeenCalledOnce()
  expect((await items(sender))[0]).toMatchObject({
    run: { runId },
    usage: [{ estimate: { cost: 0, tokens: 0 }, measured: { cost: 0.1, tokens: 2 } }]
  })
  expect(await items(other)).toEqual([])
  expect(sender.send).toHaveBeenCalledWith(workflowRuns.changed.channel, { part: 'runs', revision: 1 })
  expect(peer.send).toHaveBeenCalledWith(workflowRuns.changed.channel, { part: 'runs', revision: 1 })
  expect(other.send).not.toHaveBeenCalled()
  expect(await call(workflowRuns.control, { runId, sequence: 2, kind: 'restart' }, other)).toEqual({
    reason: 'missing'
  })
  expect(await call(workflowRuns.revoke, { file: input.plan.file }, peer)).toEqual({ ok: true })
}, 10000)

it('prüft die Bedingungen eines Schritts mit dem Stand, den die Erweiterung beiträgt (workflows/73)', async () => {
  const opened = pull(8, { createdAt: 5 })
  let at = 0
  const port = {
    latest: () => (at ? { at, until: Infinity, pulls: [opened], login: 'kim' } : undefined),
    read: vi.fn(async () => {
      at = Date.now()
      return true
    })
  }
  const completion = { kind: 'facts', minutes: 1, conditions: [{ kind: 'opened', branch: opened.branch }] }
  const { call, sender, execute, source } = await bind('prompt', undefined, { completion, port })
  // Die Frist ist schon um: Der nächste Takt liest und entscheidet.
  execute.mockImplementation(async ({ command: { runId, revision, invocationId, nodeId } }) => ({
    value: {
      kind: 'ask',
      questionId: JSON.stringify({
        ...{ facts: true, runId, revision, invocationId, nodeId },
        ...{ sessionId: 'abc', since: 1, due: 2 }
      })
    }
  }))
  const { plan } = checked(await call(workflowRuns.preview, source, sender))
  checked(await call(workflowRuns.start, { plan, keys: plan.permissions.map((p) => p.key), values: {} }, sender))
  const status = async () =>
    checked(await call(workflowRuns.list, undefined, sender)).items[0]?.run.checkpoints.at(-1)?.state.status
  await vi.waitFor(async () => expect(await status()).toBe('completed'), { timeout: 20_000, interval: 200 })
  expect(port.read).toHaveBeenCalledOnce()
  expect(execute).toHaveBeenCalledOnce()
}, 25_000)

it('schaltet einen Agentenschritt nicht ein, wenn niemand sagt, ob er ohne Menschen startet', async () => {
  const timed = { trigger: { kind: 'schedule', minutes: 1, missed: 'latest', limit: 1 } }
  const { call, sender, source } = await bind('prompt', undefined, undefined, timed)
  const { plan } = checked(await call(workflowRuns.preview, source, sender))
  const input = { plan, keys: plan.permissions.map((p) => p.key), values: {} }
  expect(await call(workflowRuns.activate, input, sender)).toEqual({ reason: 'unattended' })
})

it('verweigert den Start nach Entzug der zuvor geprüften Rechte', async () => {
  const { call, sender, input, authority, execute, items } = await setup()
  authority.allowed = false
  expect(await call(workflowRuns.start, input, sender)).toEqual({ reason: 'denied' })
  expect(await items()).toEqual([])
  expect(execute).not.toHaveBeenCalled()
})

it('lässt einen Auftrag aus einer geschlossenen Seite nicht von einem anderen Fenster ausführen', async () => {
  const { call, sender, input, execute, last } = await setup()
  sender.isClosed = () => true
  checked(await call(workflowRuns.start, input, sender))
  await vi.waitFor(async () => expect((await last())?.blockedBy).toBe('denied'), { timeout: 5000 })
  expect(execute).not.toHaveBeenCalled()
}, 10000)

it('behandelt eine fehlende Schätzung bei begrenztem Promptbudget nicht als Nullkosten', async () => {
  const { call, sender, input, execute, last, items } = await setup('prompt')
  checked(await call(workflowRuns.start, input, sender))
  await vi.waitFor(async () => expect((await last())?.blockedBy).toBe('budget'), { timeout: 5000 })
  expect(execute).not.toHaveBeenCalled()
  expect((await items())[0]?.usage).toEqual([])
}, 10000)

it('prüft vor der Wirkung erneut, ob die anfragende Seite noch zum Projekt gehört', async () => {
  const { call, sender, input, execute, last, switchProject, items } = await setup()
  // Zwischen der Meldung des gespeicherten Prüfpunkts und dem ersten Auftrag wechselt das Fenster.
  sender.send.mockImplementationOnce(switchProject)
  checked(await call(workflowRuns.start, input, sender))
  await vi.waitFor(async () => expect((await last())?.blockedBy).toBe('denied'), { timeout: 5000 })
  expect(await items(sender)).toEqual([])
  expect(execute).not.toHaveBeenCalled()
}, 10000)

it('aktiviert manuelle Abläufe nicht automatisch und verweigert Geheimnisse ohne sicheren Speicher', async () => {
  const { call, sender, input, items, execute } = await setup()
  expect(await call(workflowRuns.activate, input, sender)).toEqual({ reason: 'invalidDefinition' })
  expect(checked(await call(workflowRuns.triggers, undefined, sender)).entries).toEqual([])
  expect(await call(workflowRuns.saveSecret, { name: 'registry', value: 'privat' }, sender)).toEqual({
    reason: 'unavailable'
  })
  expect(await items()).toEqual([])
  expect(execute).not.toHaveBeenCalled()
})

it('verweigert ohne lokale Rechte auch den eingebauten Warteauftrag und beendet den Poller beim Abmelden', async () => {
  vi.useFakeTimers()
  try {
    const { call, source, sender, registry } = await bind('wait')
    const pages = vi.spyOn(registry, 'environmentPages')
    expect(await call(workflowRuns.preview, source, sender)).toEqual({ reason: 'denied' })
    const before = pages.mock.calls.length
    await vi.advanceTimersByTimeAsync(5000)
    const polled = pages.mock.calls.length
    expect(polled).toBeGreaterThan(before)
    bound?.dispose()
    bound = undefined
    await vi.advanceTimersByTimeAsync(10000)
    expect(pages).toHaveBeenCalledTimes(polled)
    await expect(call(workflowRuns.list, undefined, sender)).rejects.toThrow()
  } finally {
    vi.useRealTimers()
  }
})

it('gibt dem Monitor die Entscheidungen aus dem Behälter der Beiträge; ohne sie startet kein Entscheidungsschritt', async () => {
  const without = await bind('decision')
  expect(await without.call(workflowRuns.preview, without.source, without.sender)).toEqual({ reason: 'unavailable' })
  bound?.dispose()
  const decisions: WorkflowDecisions = { verdict: vi.fn(async () => ({ kind: 'open', cause: 'pending' }) as const) }
  const given = await bind('decision', decisions)
  const { plan } = checked(await given.call(workflowRuns.preview, given.source, given.sender))
  checked(
    await given.call(workflowRuns.start, { plan, keys: plan.permissions.map((p) => p.key), values: {} }, given.sender)
  )
  const items = async () => checked(await given.call(workflowRuns.list, undefined, given.sender)).items
  await vi.waitFor(async () => expect((await items())[0]?.run.checkpoints.at(-1)?.state.status).toBe('waiting'))
  expect(given.execute).not.toHaveBeenCalled()
}, 10000)

it('teilt eine regelmäßige Abfrage zwischen Fenstern derselben Umgebung und beendet sie beim Abbau', async () => {
  const { call, activity, root, sender, peer } = await bind('human')
  await call(workflowRuns.list, undefined, sender)
  await call(workflowRuns.list, undefined, peer)
  expect(activity.read(root.path)).toMatchObject([{ source: 'workflowTick', deliveries: 1 }])
  bound?.dispose()
  bound = undefined
  expect(activity.read(root.path)[0]?.ended).toBeDefined()
})
