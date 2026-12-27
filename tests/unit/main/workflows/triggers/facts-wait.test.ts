/**
 * Ein Promptschritt endet durch geprüfte Fakten (workflows/73): der ganze Weg im Laufmonitor mit dem echten Ausführer,
 * einem Fake für GitHub und einer gestellten Uhr. „Session“ ist ihr Stand in der Liste.
 */
import { freeTickets } from '@tests/fakes/ticket-claims'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { jsonWorkflows } from '@src/main/adapters/app-data/workflow-profile'
import type { FactsReading } from '@src/main/ports/pull-request-facts'
import type { WatchedPull } from '@src/main/ports/pull-request-watch'
import { awaitsPulls, createInteractiveExecutor, createRunMonitor, type SessionActivity } from '@src/main/workflows'
import { QUIET } from '@src/main/workflows/triggers/facts-wait'
import { asObject } from '@src/shared/util/as-object'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { targets } from '@src/shared/provider-settings'
import { readDecisionId } from '@src/shared/workflows/decision'
import { readFactsMarker } from '@src/shared/workflows/facts'
import type { WorkflowDefinition } from '@src/shared/workflows/model'
import { fakePage } from '@tests/fakes/connection'
import { recordingEvents } from '@tests/fakes/event-sink'
import { sid } from '@tests/fakes/session-id'
import { pull } from '@tests/fakes/watched-pulls'
import { environment, ok, shape } from './trigger-harness'
import { emptyListing } from '@tests/fakes/workflow-library'

let directory = ''
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'facts-wait-'))
})
afterEach(() => rmSync(directory, { recursive: true, force: true }))

const MINUTE = 60_000
const START = 1_000_000
const green = { kind: 'facts', pull: '{{start.pr}}', minutes: 60, conditions: [{ kind: 'checks-passed' }] }

function workflow(completion: unknown): WorkflowDefinition {
  return {
    id: 'def',
    version: '1',
    name: 'Pflege',
    settings: { startFields: [{ name: 'pr', type: 'string', default: '7' }] },
    nodes: [
      { ...shape, id: 'start', kind: 'start' },
      { ...shape, id: 'job', kind: 'prompt', settings: { prompt: 'Prüfe {{start.pr}}', completion } },
      { ...shape, id: 'end', kind: 'end' }
    ],
    lanes: [],
    flows: [
      { id: 'one', sourceId: 'start', targetId: 'job' },
      { id: 'two', sourceId: 'job', targetId: 'end' }
    ]
  }
}

function setup(completion: unknown = green) {
  const definition = workflow(completion)
  const profile = () => jsonWorkflows(createAppData((name) => join(directory, name)))
  const world = {
    now: START,
    session: 'working' as SessionActivity,
    pulls: [pull(7, { checks: 'running' })] as WatchedPull[],
    offline: false,
    extension: true,
    allowed: true
  }
  const send = vi.fn<Parameters<typeof createInteractiveExecutor>[0]['send']>(async () => ({ sessionId: sid('abc') }))
  let latest: FactsReading | undefined
  /** Ein Lesen des Takts oder auf Anfrage. */
  const read = vi.fn(async () => {
    latest = world.offline
      ? { at: world.now, reason: 'offline' }
      : { at: world.now, until: Infinity, pulls: world.pulls, login: 'kim' }
    return true
  })
  const facts = { latest: () => latest, read }
  const events = recordingEvents()
  const page = fakePage(1)
  const open = () =>
    createRunMonitor({
      claimTicket: freeTickets,
      data: profile(),
      environment,
      library: {
        list: emptyListing,
        version: async () => ({ definition, file: 'file', revision: 'one', metadata: { targetNamespace: 'test' } })
      },
      executors: [
        createInteractiveExecutor({
          send,
          text: catalogueTexts('de'),
          agentFor: () => targets.background,
          now: () => world.now
        })
      ],
      events,
      authority: () => ({ allowed: world.allowed, level: 'full', connected: true }),
      changed: () => {},
      triggers: { now: () => world.now, read: async () => undefined },
      facts: () => (world.extension ? facts : undefined),
      sessionActivity: async () => world.session
    })
  let monitor = open()
  const run = () => {
    const found = ok(monitor.list()).items[0]?.run
    if (!found) throw new Error('Lauf fehlt')
    return found
  }
  const state = () => run().checkpoints.at(-1)?.state
  const question = () => state()?.pending[0]?.questionId
  async function start(pr = '7') {
    const { plan } = ok(await monitor.preview({ id: 'def', version: '1' }))
    return monitor.start({ plan, keys: plan.permissions.map(({ key }) => key), values: { 'start.pr': pr } }, page)
  }
  async function started() {
    ok(await start())
    await vi.waitFor(() => expect(readFactsMarker(question())).toBeDefined())
  }
  /** Ein Takt, `minutes` später; das Lesen dazwischen ist fertig. */
  async function tick(minutes = 0) {
    world.now += minutes * MINUTE
    for (let round = 0; round < 3; round++) {
      await monitor.tick(page)
      await vi.waitFor(() => expect(state()?.pending.some(({ status }) => status === 'running')).toBe(false))
    }
  }
  /** Die Session ruht lange genug, dass ihr Ergebnis zählt. */
  async function rests() {
    world.session = 'resting'
    await tick()
    await tick(QUIET / MINUTE)
  }
  const needsYou = () => readDecisionId(question() ?? '') !== undefined
  function answer(choice: 'accept' | 'reject') {
    const last = run().checkpoints.at(-1)
    const pending = last?.state.pending[0]
    if (!last || !pending?.questionId) throw new Error('Frage fehlt')
    const { questionId, invocationId } = pending
    return monitor.control(
      {
        kind: 'answer',
        runId: run().runId,
        sequence: last.sequence,
        questionId,
        invocationId,
        answer: JSON.stringify({ questionId, choice, evidence: 'geprüft', values: {} })
      },
      page
    )
  }
  return {
    world,
    send,
    read,
    events,
    run,
    state,
    question,
    start,
    started,
    tick,
    rests,
    needsYou,
    answer,
    demand: () => awaitsPulls(profile(), environment),
    monitor: () => monitor,
    /** Die App startet neu: nur das Journal bleibt. */
    async restart() {
      latest = undefined
      monitor = open()
      await monitor.ready
    }
  }
}

describe('Abschluss durch Fakten', () => {
  it('ist fertig, wenn die Session ruht und GitHub die Bedingung am aktuellen Commit zeigt', async () => {
    const context = setup()
    await context.started()
    expect(context.demand()).toBe(true)
    context.world.pulls = [pull(7, { checks: 'passed' })]
    await context.tick(1)
    expect(context.state()?.status).toBe('waiting')
    await context.rests()
    expect(context.state()?.status).toBe('completed')
    expect(context.demand()).toBe(false)
    expect(context.send).toHaveBeenCalledOnce()
  })

  it('sagt beim Prüfen, dass er auf den Agenten wartet, danach auf dich', async () => {
    const context = setup()
    await context.started()
    const waits = () =>
      context.events.events.flatMap(({ name, payload }) =>
        name === 'workflow.run-waiting' ? [asObject(payload)['for']] : []
      )
    expect(waits()).toEqual(['agent'])
    context.world.pulls = [pull(7, { checks: 'failed' })]
    await context.rests()
    expect(waits()).toEqual(['agent', 'human'])
  })

  it('wartet nach dem Ende der Session weiter, solange nur noch die CI läuft, auch ohne Netz', async () => {
    const context = setup()
    await context.started()
    await context.rests()
    expect(context.needsYou()).toBe(false)
    context.world.offline = true
    await context.read()
    await context.tick(10)
    expect(context.needsYou()).toBe(false)
    context.world.offline = false
    context.world.pulls = [pull(7, { checks: 'passed' })]
    await context.read()
    await context.tick(5)
    expect(context.state()?.status).toBe('completed')
  })

  it.each([
    ['die CI scheitert', { pulls: [pull(7, { checks: 'failed' })] }],
    ['es keine CI gibt', { pulls: [pull(7)] }],
    ['GitHub nicht lesbar ist', { offline: true }],
    ['die Erweiterung fehlt', { extension: false }]
  ])('braucht dich nach dem Ende der Session, wenn %s; du schließt ihn ab', async (_, change) => {
    const context = setup()
    await context.started()
    Object.assign(context.world, change)
    await context.rests()
    expect(context.needsYou()).toBe(true)
    expect(readDecisionId(context.question() ?? '')?.sessionId).toBe(sid('abc'))
    ok(await context.answer('accept'))
    await vi.waitFor(() => expect(context.state()?.status).toBe('completed'))
    expect(context.send).toHaveBeenCalledOnce()
  })

  it('lässt dich den Schritt nach einer Ablehnung wiederholen: ein neuer Auftrag mit neuer Frist', async () => {
    const context = setup()
    await context.started()
    context.world.offline = true
    await context.rests()
    ok(await context.answer('reject'))
    await vi.waitFor(() => expect(context.state()?.pending[0]?.status).toBe('rejected'))
    const { runId, checkpoints } = context.run()
    const invocationId = context.state()?.pending[0]?.invocationId ?? 0
    ok(
      await context.monitor().control({ kind: 'retry', runId, sequence: checkpoints.length, invocationId }, fakePage(1))
    )
    await vi.waitFor(() => expect(readFactsMarker(context.question())?.since).toBe(context.world.now))
    expect(context.send).toHaveBeenCalledTimes(2)
  })

  it('braucht dich mit der Frist, auch wenn die Session noch arbeitet', async () => {
    const context = setup()
    await context.started()
    await context.tick(59)
    expect(context.needsYou()).toBe(false)
    await context.tick(1)
    expect(context.needsYou()).toBe(true)
  })

  it('liest mit der Frist noch einmal: Gilt alles, ist er fertig', async () => {
    const context = setup()
    await context.started()
    await context.read()
    context.world.pulls = [pull(7, { checks: 'passed' })]
    await context.tick(60)
    expect(context.state()?.status).toBe('completed')
  })

  it('zählt eine kurze Pause der Session nicht als Ende', async () => {
    const context = setup()
    await context.started()
    context.world.pulls = [pull(7)]
    context.world.session = 'resting'
    await context.tick()
    context.world.session = 'working'
    await context.tick(1)
    context.world.session = 'resting'
    await context.tick(1)
    await context.tick(1)
    expect(context.needsYou()).toBe(false)
    await context.tick(1)
    expect(context.needsYou()).toBe(true)
  })

  it('wartet bis zur Frist, wenn sich über die Session nichts sagen lässt', async () => {
    const context = setup()
    await context.started()
    context.world.session = undefined
    context.world.pulls = [pull(7, { checks: 'failed' })]
    await context.tick()
    await context.tick(10)
    expect(context.needsYou()).toBe(false)
    context.world.pulls = [pull(7, { checks: 'passed' })]
    await context.read()
    await context.tick(1)
    expect(context.state()?.status).toBe('completed')
  })
})

describe('Neustart der App', () => {
  it('prüft weiter, ohne den Auftrag erneut zu senden', async () => {
    const context = setup()
    await context.started()
    await context.restart()
    context.world.pulls = [pull(7, { checks: 'passed' })]
    await context.rests()
    expect(context.state()?.status).toBe('completed')
    expect(context.send).toHaveBeenCalledOnce()
  })

  it('zählt die Frist ab dem ursprünglichen Beginn', async () => {
    const context = setup()
    await context.started()
    context.world.now += 40 * MINUTE
    await context.restart()
    await context.tick(19)
    expect(context.needsYou()).toBe(false)
    await context.tick(1)
    expect(context.needsYou()).toBe(true)
    expect(context.send).toHaveBeenCalledOnce()
  })
})

describe('Fakten, kein Vertrauen', () => {
  it('nimmt während der Prüfung keine Antwort von außen an', async () => {
    const context = setup()
    await context.started()
    expect(await context.answer('accept')).toEqual({ reason: 'denied' })
    expect(readFactsMarker(context.question())).toBeDefined()
  })

  it('gibt ohne Recht zur Fortsetzung nichts frei, sondern braucht dich', async () => {
    const context = setup()
    await context.started()
    context.world.pulls = [pull(7, { checks: 'passed' })]
    context.world.allowed = false
    await context.rests()
    expect(context.state()?.status).toBe('blocked')
    expect(context.needsYou()).toBe(true)
  })

  it('sendet ohne gültige Nummer des Pull Requests nichts', async () => {
    const context = setup()
    ok(await context.start('sieben'))
    await vi.waitFor(() => expect(context.state()?.pending[0]?.status).toBe('failed'))
    expect(context.send).not.toHaveBeenCalled()
  })
})

it('lässt einen Schritt mit Bestätigung, wie er war', async () => {
  const context = setup('confirmation')
  ok(await context.start())
  await vi.waitFor(() => expect(context.needsYou()).toBe(true))
  await context.rests()
  await context.tick(120)
  expect(context.needsYou()).toBe(true)
  expect(context.read).not.toHaveBeenCalled()
  expect(context.demand()).toBe(false)
  ok(await context.answer('accept'))
  await vi.waitFor(() => expect(context.state()?.status).toBe('completed'))
})
