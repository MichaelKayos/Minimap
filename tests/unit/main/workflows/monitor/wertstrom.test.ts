// Der Wertstrom (docs/wertstrom.md) durch Bibliothek, Freigaben, Journal und Teilläufe der App. Nur die Arbeit der
// Agenten und die Antworten der Menschen sind gestellt.
import { freeTickets } from '@tests/fakes/ticket-claims'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import {
  createRunMonitor,
  createServiceExecutor,
  createWorkflowLibrary,
  type WorkflowExecutor
} from '@src/main/workflows'
import { absolutePath } from '@src/shared/brands'
import { memoryFiles } from '@tests/fakes/memory-files'
import { fakeSetupShell } from '@tests/fakes/setup-shell'
import { FILES, MAIN, outputsOf } from '@tests/unit/shared/workflows/bpmn/wertstrom.testutil'

const VERSION = '1.0.0'
const WAIT = { timeout: 10_000 }
const environment = absolutePath('/projekt')
let folder = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'wertstrom-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

function value<T extends object>(result: T): Exclude<T, { reason: string }>
function value(result: object) {
  if ('reason' in result) throw new Error(String(result.reason))
  return result
}

const ANSWERS: Record<string, string | boolean> = {
  gegenstand: '.scratch/demo/specs/x.md',
  profil: 'fast',
  ticket: '.scratch/demo/issues/01-x.md',
  discoveryEntscheid: 'weiter',
  loesungEntscheid: 'weiter',
  bereitEntscheid: 'bereit',
  lieferEntscheid: 'fertig',
  releaseEntscheid: 'freigeben',
  stoerung: false,
  wirkung: 'erreicht',
  hotfixWeg: 'beheben'
}

async function published() {
  const drafts = FILES.map((id) => [
    `.minimap/workflows/${id}.bpmn`,
    readFileSync(join('.minimap', 'workflows', `${id}.bpmn`), 'utf8')
  ])
  const library = createWorkflowLibrary(memoryFiles(Object.fromEntries(drafts)), environment)
  // Teilworkflows zuerst: Der Hauptworkflow bindet beim Veröffentlichen deren genaue Dateien.
  for (const id of [...FILES.slice(1), MAIN]) {
    const { revision } = value(await library.open({ file: `${id}.bpmn` }))
    value(await library.publish({ file: `${id}.bpmn`, revision, version: VERSION }))
  }
  return library
}

/** `asking` hält an diesem Schritt an und wartet auf eine Antwort, wie ein Mensch im echten Lauf. */
async function setup(phases: string[], asking?: string) {
  const library = await published()
  const steps: string[] = []
  const queue = [...phases]
  const executor: WorkflowExecutor = {
    available: (node) => node.kind === 'prompt' || node.kind === 'human',
    async execute({ node, run, command }) {
      const key = `${run.definition.id}/${node.id}`
      if (key === asking && command.kind === 'execute') return { value: { kind: 'ask', questionId: 'frage' } }
      steps.push(key)
      const outputs = Object.fromEntries(
        outputsOf(node).map((o) => [
          o.name,
          o.name === 'phase'
            ? (queue.shift() ?? 'ende')
            : (ANSWERS[o.name] ?? (o.type === 'boolean' ? true : 'geprüft'))
        ])
      )
      return { value: { kind: 'complete', outputs } }
    }
  }
  const calls = createServiceExecutor({
    files: memoryFiles({}),
    shell: fakeSetupShell(),
    workflow: async (input) => (input.callChild ? input.callChild(input) : { kind: 'reject' })
  })
  const open = () =>
    createRunMonitor({
      claimTicket: freeTickets,
      manualRepeat: vi.fn(),
      data: jsonWorkflows(createAppData((name) => join(folder, name))),
      environment,
      library,
      // Wie `localAuthority` in src/main/app/workflow-actors.ts: Eine neue Session bekommt höchstens „edit“.
      authority: ({ effect }) => ({
        allowed: true,
        level: effect.right === 'prompt' ? 'workspace' : 'full',
        connected: true
      }),
      executors: [executor, calls],
      changed: vi.fn()
    })
  return { open, steps, library }
}
type Monitor = ReturnType<Awaited<ReturnType<typeof setup>>['open']>

async function start(monitor: Monitor, id: string, values: Record<string, string>) {
  const { plan, calls } = value(await monitor.preview({ id, version: VERSION }))
  const granted = calls.map((item) => ({ plan: item.plan, keys: item.plan.permissions.map((p) => p.key) }))
  return value(await monitor.start({ plan, keys: plan.permissions.map((p) => p.key), calls: granted, values }))
}
type Listed = ReturnType<typeof runsOf>[number]
const runsOf = (monitor: Monitor) => value(monitor.list()).items.map((item) => item.run)
const statusOf = (monitor: Monitor, runId: string) =>
  runsOf(monitor)
    .find((run) => run.runId === runId)
    ?.checkpoints.at(-1)?.state.status

/** Der Lauf mit seinem letzten Stand und dem Schritt, auf den er wartet; fehlt etwas davon, scheitert der Test. */
function waiting(monitor: Monitor, match: (run: Listed) => boolean) {
  const run = runsOf(monitor).find(match)
  const point = run?.checkpoints.at(-1)
  const step = point?.state.pending[0]
  if (!run || !point || !step) throw new Error('Kein wartender Lauf')
  return {
    status: point.state.status,
    at: { runId: run.runId, sequence: point.sequence, invocationId: step.invocationId }
  }
}

const IDEA = { 'start.anliegen': 'Eine neue Idee' }

it('bekommt für jede Phase einen Startplan mit den Rechten, die die App einer neuen Session gibt', async () => {
  const { open } = await setup([])
  const monitor = open()
  for (const id of FILES) expect(await monitor.preview({ id, version: VERSION }), id).toHaveProperty('plan')
})

it('führt den Hauptworkflow über freigegebene Teilläufe und kehrt nach jeder Phase zur Wahl zurück', async () => {
  const phases = ['verfeinerung', 'wirkung']
  const { open, steps } = await setup(phases)
  const monitor = open()
  const { runId } = await start(monitor, MAIN, IDEA)
  await vi.waitFor(() => expect(statusOf(monitor, runId)).toBe('completed'), WAIT)
  const order = steps.map((s) => s.replace(/^wertstrom-/u, ''))
  expect(order.filter((s) => s === 'wertstrom/wahl')).toHaveLength(3)
  expect(order.indexOf('verfeinerung/festhalten')).toBeLessThan(order.indexOf('wirkung/messen'))
  expect(order.at(-1)).toBe('wertstrom/wahl')
}, 30_000)

it('nennt vor dem Start jede Phase, deren Rechte fehlen, und startet ohne sie nicht', async () => {
  const { open, steps } = await setup(['wirkung'])
  const monitor = open()
  const { plan, calls } = value(await monitor.preview({ id: MAIN, version: VERSION }))
  expect(calls.map((item) => item.plan.id).sort()).toEqual(FILES.slice(1).sort())
  const keys = plan.permissions.map((p) => p.key)
  expect(await monitor.start({ plan, keys, values: IDEA })).toMatchObject({
    reason: 'denied',
    workflow: expect.any(String)
  })
  expect(steps).toEqual([])
  // Gegenprobe: Allein die Freigabe hat gefehlt.
  const { runId } = await start(monitor, MAIN, IDEA)
  await vi.waitFor(() => expect(statusOf(monitor, runId)).toBe('completed'), WAIT)
}, 30_000)

it('geht nach einem Neustart der App von selbst weiter, sobald die Phase beantwortet ist', async () => {
  const { open } = await setup(['verfeinerung'], `${MAIN}-verfeinerung/entscheid`)
  const first = open()
  const { runId } = await start(first, MAIN, IDEA)
  const child = (run: Listed) => run.source?.runId === runId
  await vi.waitFor(() => expect(waiting(first, child).status).toBe('waiting'), WAIT)

  const second = open()
  await second.open()
  expect(statusOf(second, runId)).toBe('running')
  value(await second.control({ kind: 'answer', ...waiting(second, child).at, questionId: 'frage', answer: 'ja' }))
  await vi.waitFor(() => expect(statusOf(second, runId)).toBe('completed'), WAIT)
}, 30_000)
