/**
 * Ein Lauf eines Autopiloten für die Tests des Halts (workflows/84): der echte Laufmonitor mit einem Zeitplan als
 * Auslöser, dem echten Ausführer für Prompts, einer gestellten Uhr und Sessions im Speicher. `reopen` ist ein Neustart
 * der App mit derselben Ablage.
 */
import { join } from 'node:path'
import { expect, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import type { HaltSessions, SessionStanding } from '@src/main/ports/halt-sessions'
import type { FactsReading } from '@src/main/ports/pull-request-facts'
import {
  createInteractiveExecutor,
  createRunMonitor,
  createServiceExecutor,
  type WorkflowOutcome
} from '@src/main/workflows'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { targets } from '@src/shared/provider-settings'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { fakePage } from '@tests/fakes/connection'
import { recordingEvents } from '@tests/fakes/event-sink'
import { memoryFiles } from '@tests/fakes/memory-files'
import { sid } from '@tests/fakes/session-id'
import { fakeSetupShell } from '@tests/fakes/setup-shell'
import { freeTickets } from '@tests/fakes/ticket-claims'
import { commitOf, labels, pull } from '@tests/fakes/watched-pulls'
import { emptyListing } from '@tests/fakes/workflow-library'
import { environment, ok, shape } from '../triggers/trigger-harness'

export const MINUTE = 60_000
const START = 1_000_000

/** Geprüfte Bedingungen mit einer Frist von einer Stunde; das Label muss seit dem Beginn des Schritts gesetzt sein. */
const fresh = {
  kind: 'facts',
  pull: '{{start.pr}}',
  minutes: 60,
  conditions: [{ kind: 'label', label: 'done', fresh: true }]
}
export const promptNode = (id = 'job', completion: unknown = fresh): WorkflowNode => ({
  ...shape,
  id,
  kind: 'prompt',
  settings: { prompt: 'Prüfe {{start.pr}}', completion }
})
export const serviceNode: WorkflowNode = {
  ...shape,
  id: 'dienst',
  kind: 'service',
  settings: { completion: 'result', action: { kind: 'message', target: 'human:local', text: 'Fertig' } }
}
export const timerNode: WorkflowNode = {
  ...shape,
  id: 'warten',
  kind: 'human',
  settings: { wait: { kind: 'timer', minutes: 30 }, completion: 'result' }
}
export const callNode = (settings: Record<string, unknown> = {}): WorkflowNode => ({
  ...shape,
  id: 'aufruf',
  kind: 'call',
  calledWorkflowId: 'kind',
  calledVersion: '1',
  settings: { calledFile: 'kind', outputs: [], ...settings }
})

function model(id: string, tasks: WorkflowNode[]): WorkflowDefinition {
  const trigger = { kind: 'schedule', minutes: 100_000, limit: 1, missed: 'skip' }
  const startFields = [{ name: 'pr', type: 'string', default: '7' }]
  const nodes: WorkflowNode[] = [
    { ...shape, id: 'start', kind: 'start', ...(id === 'def' && { settings: { trigger } }) },
    ...tasks,
    { ...shape, id: 'end', kind: 'end' }
  ]
  const flows = nodes.slice(1).map((n, i) => ({ id: `f${i}`, sourceId: nodes[i]?.id ?? '', targetId: n.id }))
  return { id, version: '1', name: id, settings: { startFields }, nodes, lanes: [], flows }
}

export function haltHarness(directory: string, tasks: WorkflowNode[] = [promptNode()], child?: WorkflowNode[]) {
  const documents = [model('def', tasks), ...(child ? [model('kind', child)] : [])]
  const world = {
    now: START,
    activity: 'working' as 'working' | 'resting' | 'asking' | 'unlisted' | undefined,
    /** Seit wann das Label gesetzt ist; ohne Wert fehlt es. */
    labelled: undefined as number | undefined,
    owns: true,
    /** Die Anbieter sind nach dem Start der App noch nicht geprüft. */
    checking: false,
    sessions: new Map<string, SessionStanding>(),
    /** Was in welcher Folge geschah. */
    log: [] as string[]
  }
  let started = 0
  const send = vi.fn<Parameters<typeof createInteractiveExecutor>[0]['send']>(async () => {
    const id = 's' + String(++started)
    world.sessions.set(id, 'running')
    return { sessionId: sid(id) }
  })
  const sessions = {
    look: vi.fn<HaltSessions['look']>(async (_, id) => world.sessions.get(id)),
    end: vi.fn<HaltSessions['end']>(async (id) => {
      world.log.push('end ' + id + ' ' + String(state()?.status))
      world.sessions.set(id, 'ended')
      return 'ended'
    }),
    wake: vi.fn<HaltSessions['wake']>(async ({ sessionId, begin }) => {
      if (!begin()) return 'resume-failed'
      world.log.push('wake ' + sessionId + ' ' + String(state()?.status))
      world.sessions.set(sessionId, 'running')
      return 'woken'
    })
  }
  const done = labels('done')
  const labeled = (at: number) => new Map(done.map((label) => [label, at]))
  const message = vi.fn(async (): Promise<WorkflowOutcome> => ({ kind: 'complete' }))
  const reading = (): FactsReading => ({
    at: world.now,
    until: Infinity,
    pulls: [pull(7, world.labelled === undefined ? {} : { labels: done, labeledAt: labeled(world.labelled) })],
    login: 'kim'
  })
  const facts = { latest: reading, read: async () => true }
  const events = recordingEvents('test', () => world.now)
  const page = fakePage(1)
  const spare = vi.fn<(runId: string) => undefined>()
  const lane = {
    spare,
    attach: () => undefined,
    settle: async () => undefined,
    turnOf: () => 'free' as const,
    beside: () => [],
    leads: () => false,
    holds: () => false,
    started: () => undefined
  }
  const open = () =>
    createRunMonitor({
      claimTicket: freeTickets,
      data: jsonWorkflows(createAppData((name) => join(directory, name))),
      environment,
      library: {
        list: async () => ({
          ...(await emptyListing()),
          items: documents.map(({ id }) => ({
            file: id,
            revision: '1',
            id,
            name: id,
            version: '1',
            archived: false,
            preview: { nodes: [], flows: [] }
          }))
        }),
        version: async ({ id }) => {
          const definition = documents.find((item) => item.id === id)
          if (!definition) return { reason: 'missing', entry: id }
          return { definition, file: id, revision: 'one', metadata: { targetNamespace: 'test' } }
        }
      },
      executors: [
        createInteractiveExecutor({
          send,
          text: catalogueTexts('de'),
          agentFor: () => targets.background,
          head: async () => commitOf('a'),
          now: () => world.now
        }),
        createServiceExecutor({
          files: memoryFiles({}),
          shell: fakeSetupShell(),
          message,
          workflow: async (input) => (input.callChild ? input.callChild(input) : { kind: 'reject' })
        })
      ],
      events,
      authority: () => ({ allowed: true, level: 'full', connected: true }),
      changed: () => {},
      triggers: { now: () => world.now, read: async () => undefined },
      facts: () => facts,
      unattended: () => true,
      owns: () => world.owns,
      checking: () => world.checking,
      lane,
      haltSessions: sessions,
      sessionActivity: async () => world.activity
    })
  let monitor = open()
  const items = () => ok(monitor.list()).items.map(({ run }) => run)
  const run = (id = 'def') => {
    const found = items().find(({ definition }) => definition.id === id)
    if (!found) throw new Error('Lauf fehlt: ' + id)
    return found
  }
  function state(id = 'def') {
    return items()
      .find(({ definition }) => definition.id === id)
      ?.checkpoints.at(-1)?.state
  }
  async function tick(minutes = 0) {
    world.now += minutes * MINUTE
    await monitor.tick(page)
  }
  /** Der Zeitplan startet den Lauf; er wartet danach, bis `count` Sessions gestartet sind. */
  async function begin(count = 1) {
    const { plan, calls } = ok(await monitor.preview({ id: 'def', version: '1' }))
    const keysOf = (own: typeof plan) => own.permissions.map(({ key }) => key)
    const consent = calls.map((called) => ({ plan: called.plan, keys: keysOf(called.plan) }))
    ok(await monitor.triggers.activate({ plan, values: {}, keys: keysOf(plan), calls: consent }))
    await tick(100_000)
    await vi.waitFor(() => expect(send.mock.calls.length).toBeGreaterThanOrEqual(count), { timeout: 5000 })
  }
  /** Der Schritt wartet auf seine Bedingungen. */
  const waits = (id = 'def') => vi.waitFor(() => expect(state(id)?.pending[0]?.status).toBe('waiting'))
  return {
    world,
    send,
    message,
    sessions,
    /** Die Läufe, die die Fastlane bis zum Ende des Halts verschont. */
    spare,
    events,
    page,
    run,
    state,
    tick,
    begin,
    waits,
    get monitor() {
      return monitor
    },
    halt: (id = 'def') => monitor.halts.halt(run(id).runId, 'fastlane', page),
    resume: (id = 'def') => monitor.halts.resume(run(id).runId, page),
    reopen: () => void (monitor = open())
  }
}
