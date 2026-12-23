// Zustellung über Läufe hinweg (agent-driven-interactions/08), mit den Beobachtungen aus Ticket 05 am echten
// Provider: zwei gleichzeitige Warteaufrufe, App hart beendet während eines Wartens, geordnetes Beenden. Der
// Provider ist ein SDK-Client am echten MCP-Prozess (`harness.ts`), der Speicher der Ersatz aus 06.
// Ein neuer Lauf derselben Session holt gespeicherte Antworten mit seinem eigenen Grant ab; der Controller
// selbst startet nie einen Lauf (das entscheidet `delivery-resume.ts` mit Erlaubnis).
import { afterEach, describe, expect, it } from 'vitest'
import { createStoredController, type StoredController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { memoryInteractionStore } from '../../../fakes/interaction-store'
import { sessionA, startHarness, type Harness } from './harness'

const content = {
  type: 'custom',
  package: 'fragen',
  question: {
    id: 'layout',
    options: [
      { id: 'side', label: 'Seitenleiste' },
      { id: 'top', label: 'Kopfleiste' }
    ]
  }
}
const answer = { eventId: 'klick-1', version: 1, kind: 'answer', payload: { layout: 'top' } }
const I1 = interactionIdFrom('i1')!

type Memory = ReturnType<typeof memoryInteractionStore>
const harnesses: Harness[] = []
const controllers: StoredController[] = []

afterEach(async () => {
  for (const each of harnesses.splice(0)) await each.dispose()
  for (const each of controllers.splice(0)) each.dispose()
})

/** Ein Programmlauf der App mit Controller über `memory` und eigener Pipe. */
async function appRun(memory: Memory) {
  let events = 0
  const controller = createStoredController(
    { now: Date.now, newId: () => I1, newEventId: () => eventIdFrom(`x${++events}`)! },
    memory.restart()
  )
  controllers.push(controller)
  const harness = await startHarness(controller)
  harnesses.push(harness)
  return { controller, harness }
}

const jobs = (memory: Memory, environment: string) =>
  (memory.store.pending(environment) as { job: { eventId: string; attempts: number } }[]).map(({ job }) => ({
    eventId: job.eventId,
    attempts: job.attempts
  }))

describe('Zustellung über Läufe', () => {
  it('zwei gleichzeitige Warteaufrufe erhalten dieselbe Antwort mit derselben eventId aus einem Auftrag', async () => {
    const memory = memoryInteractionStore()
    const { controller, harness } = await appRun(memory)
    const agent = await harness.agent()
    await agent.call('create_interaction', { requestKey: 'k1', content })
    const wait = () => agent.call('wait_for_response', { interactionId: 'i1', afterSequence: 0, waitMs: 30_000 })
    const both = Promise.all([wait(), wait()])
    await new Promise((done) => setTimeout(done, 50))
    controller.submit(I1, answer)
    const [one, two] = await both
    expect(one.structured).toMatchObject({ event: { eventId: 'klick-1' } })
    expect(two.structured).toMatchObject({ event: { eventId: 'klick-1' } })
    expect(jobs(memory, harness.root)).toEqual([{ eventId: 'klick-1', attempts: 2 }])
  })

  it('nach hartem Beenden während eines Wartens erhält ein neuer Lauf derselben Session die Antwort', async () => {
    const memory = memoryInteractionStore()
    const before = await appRun(memory)
    const old = await before.harness.agent(sessionA, 'run-1')
    await old.call('create_interaction', { requestKey: 'k1', content })
    void old.call('wait_for_response', { interactionId: 'i1', afterSequence: 0, waitMs: 30_000 }).catch(() => undefined)
    // Hart beendet: kein dispose, kein Widerruf; nur die Daten überleben.
    const { controller, harness } = await appRun(memory)
    const environment = before.harness.root
    expect(controller.interactionsOf(environment)).toMatchObject([{ id: 'i1', state: 'pending' }])
    expect(controller.submit(I1, answer)).toHaveProperty('value')
    expect(jobs(memory, environment)).toEqual([{ eventId: 'klick-1', attempts: 0 }])

    const { token, grant } = harness.gateway.issue({
      environmentId: environment,
      root: harness.root,
      principal: 'claude',
      sessionId: sessionA,
      runId: 'run-2'
    })
    const resumed = await harness.agentWith(token, grant)
    const got = await resumed.call('wait_for_response', { interactionId: 'i1', afterSequence: 0, waitMs: 0 })
    expect(got.structured).toMatchObject({ cursor: 1, event: { eventId: 'klick-1', kind: 'answer' } })
    await resumed.call('get_response', { interactionId: 'i1', afterSequence: 0, ackThrough: 1 })
    expect(jobs(memory, environment)).toEqual([])
  })

  it('geordnetes Beenden: ein offenes Warten endet sofort mit pending, nichts ändert sich', async () => {
    const memory = memoryInteractionStore()
    const { controller, harness } = await appRun(memory)
    const agent = await harness.agent()
    await agent.call('create_interaction', { requestKey: 'k1', content })
    const waiting = agent.call('wait_for_response', { interactionId: 'i1', afterSequence: 0, waitMs: 30_000 })
    await new Promise((done) => setTimeout(done, 50))
    const stateBefore = controller.interactionsOf(harness.root)
    const started = Date.now()
    harness.gateway.dispose()
    controller.dispose()
    const ended = await waiting
    expect(Date.now() - started).toBeLessThan(5_000)
    expect(ended.structured).toMatchObject({ state: 'pending', cursor: 0 })
    expect(controller.interactionsOf(harness.root)).toEqual(stateBefore)
    expect(jobs(memory, harness.root)).toEqual([])
  })
})
