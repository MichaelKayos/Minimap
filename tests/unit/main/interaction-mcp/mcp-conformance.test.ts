/**
 * Dieselbe Nachrichtenform für Fake und echten Controller (agent-driven-interactions/02):
 * Eine Folge von Aufrufen läuft über MCP und Pipe einmal gegen den Fake aus
 * `tests/fakes/` und einmal gegen den Controller auf dem Buch aus 01. Jedes
 * Ergebnis besteht dasselbe Ausgabeschema, und die Form (Schlüssel und Typen)
 * ist gleich. Dazu die Grenzen, die nur der echte Controller hat.
 */
import { afterEach, describe, expect, it } from 'vitest'
import * as v from 'valibot'
import { readEvent } from '@src/shared/interactions/events'
import { eventIdFrom, interactionIdFrom, type InteractionId } from '@src/shared/interactions/ids'
import { INTERACTION_STATES } from '@src/shared/interactions/interaction'
import { INTERACTION_REASONS } from '@src/shared/interactions/reasons'
import { interactionLink } from '@src/shared/interactions/terminal-link'
import { createBookController } from '@src/main/interaction-mcp'
import type { InteractionController } from '@src/main/ports/interaction-controller'
import { fakeInteractionController } from '../../../fakes/interaction-controller'
import { choice, sessionB, startHarness, type Harness } from './harness'

const counter = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const state = v.picklist(INTERACTION_STATES)
const event = v.custom((value) => !('reason' in readEvent(value)))
const view = v.strictObject({
  interactionId: v.string(),
  version: counter,
  revision: counter,
  state,
  cursor: counter,
  event: v.optional(event)
})
// create_interaction nennt dazu den Verweis für das Terminal (Ticket 34).
const created = v.strictObject({ ...view.entries, link: v.pipe(v.string(), v.startsWith('minimap://interaction/')) })
const stateView = v.strictObject({
  interactionId: v.string(),
  version: counter,
  revision: counter,
  state,
  purpose: v.string(),
  mode: v.string(),
  level: v.string(),
  title: v.optional(v.string()),
  expiresAt: v.optional(v.string()),
  sequence: counter,
  acknowledged: counter
})
const refusal = v.strictObject({ reason: v.picklist(INTERACTION_REASONS), path: v.optional(v.string()) })
const OUTPUT = {
  get_capabilities: v.looseObject({ contract: v.literal(1), tools: v.array(v.string()) }),
  create_interaction: created,
  update_interaction: stateView,
  wait_for_response: view,
  get_response: v.strictObject({
    interactionId: v.string(),
    events: v.array(event),
    cursor: counter,
    acknowledged: counter
  }),
  get_state: stateView,
  list_interactions: v.strictObject({ interactions: v.array(stateView), next: v.optional(v.string()) }),
  close_interaction: stateView
} as const

/** Die Form eines Werts: Schlüssel und Typen, ohne die Werte selbst. */
function shape(value: unknown): unknown {
  if (Array.isArray(value)) return value.length ? [shape(value[0])] : []
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .map(([key, item]) => [key, shape(item)])
        .sort()
    )
  return typeof value
}

const id = (text: string): InteractionId => interactionIdFrom(text)!

function book() {
  let ids = 0
  let events = 0
  return createBookController({
    now: () => Date.parse('2026-12-17T10:00:00Z'),
    newId: () => id(`i${++ids}`),
    newEventId: () => eventIdFrom(`c${++events}`)!
  })
}

let harness: Harness | undefined
afterEach(async () => {
  await harness?.dispose()
  harness = undefined
})

/** Dieselbe Folge gegen einen Controller; `answer` steht für die Bestätigung im App-Rahmen. */
async function sequence(controller: InteractionController, answer: (id: string) => void) {
  harness = await startHarness(controller)
  const agent = await harness.agent()
  const stranger = await harness.agent(sessionB, 'run-2')
  const replies: { tool: string; isError: boolean; structured: Record<string, unknown> }[] = []
  const call = async (who: typeof agent, tool: keyof typeof OUTPUT, args: Record<string, unknown> = {}) => {
    const reply = await who.call(tool, args)
    expect(JSON.parse(reply.text)).toEqual(reply.structured)
    expect(v.is(reply.isError ? refusal : OUTPUT[tool], reply.structured), `${tool}: ${reply.text}`).toBe(true)
    replies.push({ tool, isError: reply.isError, structured: reply.structured })
    return reply.structured
  }
  await call(agent, 'get_capabilities')
  const created = await call(agent, 'create_interaction', choice('nav-1'))
  const interactionId = String(created['interactionId'])
  await call(agent, 'wait_for_response', { interactionId, afterSequence: 0 })
  answer(interactionId)
  await call(agent, 'wait_for_response', { interactionId, afterSequence: 0, waitMs: 1_000 })
  await call(agent, 'get_response', { interactionId, afterSequence: 0 })
  await call(agent, 'get_state', { interactionId })
  await call(agent, 'list_interactions')
  await call(agent, 'update_interaction', {
    requestKey: 'nav-2',
    interactionId,
    baseVersion: 1,
    content: { type: 'note' }
  })
  const current = await call(agent, 'get_state', { interactionId })
  const revision = current['revision']
  await call(agent, 'close_interaction', { requestKey: 'nav-3', interactionId, revision, reason: 'cancelled' })
  await call(stranger, 'get_state', { interactionId })
  await call(stranger, 'get_response', { interactionId, afterSequence: 0 })
  await call(stranger, 'close_interaction', { requestKey: 'x-1', interactionId, revision, reason: 'cancelled' })
  await call(stranger, 'wait_for_response', { interactionId, afterSequence: 0 })
  return replies
}

describe('Konformität von Fake und Controller auf dem Buch', () => {
  it('dieselbe Folge ergibt dieselbe Nachrichtenform', async () => {
    const fake = fakeInteractionController()
    const fromFake = await sequence(fake, (interaction) => fake.answer(interaction, { optionId: 'side' }))
    await harness?.dispose()
    const real = book()
    const submission = { eventId: 'e1', version: 1, kind: 'answer', payload: { optionId: 'side' } }
    const fromBook = await sequence(real, (interaction) => {
      expect(real.submit(id(interaction), submission)).toHaveProperty('value')
    })
    expect(fromBook.map((reply) => [reply.tool, reply.isError])).toEqual(
      fromFake.map((reply) => [reply.tool, reply.isError])
    )
    expect(shape(fromBook)).toEqual(shape(fromFake))
    expect(fromBook.at(-1)?.structured).toEqual({ reason: 'unauthorized', path: '/interactionId' })
  })
})

describe('Controller auf dem Buch', () => {
  it('ein abgebrochenes Warten ändert das Buch nicht und erzeugt keine Ablehnung', async () => {
    const real = book()
    harness = await startHarness(real)
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', choice('nav-1'))
    const interactionId = String(created.structured['interactionId'])
    const before = real.book()
    // Ohne Uhr: Abbruch und Widerruf erst, wenn das Warten am Buch begonnen hat (`onWait`).
    const begun = () =>
      new Promise<void>((done) => {
        const off = real.onWait((wait) => {
          if (wait.kind !== 'waiting') return
          off()
          done()
        })
      })
    const stop = new AbortController()
    const first = begun()
    const waiting = agent.call('wait_for_response', { interactionId, afterSequence: 0, waitMs: 30_000 }, stop.signal)
    await first
    stop.abort()
    await expect(waiting).rejects.toThrow()
    const second = begun()
    const revoked = agent.call('wait_for_response', { interactionId, afterSequence: 0, waitMs: 30_000 })
    await second
    harness.gateway.revoke(agent.grant.id)
    expect((await revoked).structured).toMatchObject({ state: 'pending', cursor: 0 })
    expect(real.book()).toBe(before)
    expect(real.book().interactions[interactionId]?.events).toEqual([])
  })

  it('create_interaction liefert den Verweis minimap://interaction/<id> für das Terminal (I2)', async () => {
    harness = await startHarness(book())
    const agent = await harness.agent()
    const made = await agent.call('create_interaction', choice('nav-1'))
    const interactionId = interactionIdFrom(String(made.structured['interactionId']))!
    expect(made.structured['link']).toBe(interactionLink(interactionId))
    // Dieselbe Anlage noch einmal (gleicher requestKey) nennt denselben Verweis.
    expect((await agent.call('create_interaction', choice('nav-1'))).structured['link']).toBe(
      interactionLink(interactionId)
    )
  })

  it('Wiederholung mit gleichem requestKey gibt dieselbe ID, andere Nutzdaten conflict; fremde Sessions zählen getrennt', async () => {
    harness = await startHarness(book())
    const agent = await harness.agent()
    const first = await agent.call('create_interaction', choice('nav-1'))
    const again = await agent.call('create_interaction', choice('nav-1'))
    expect(again.structured['interactionId']).toBe(first.structured['interactionId'])
    const other = await agent.call('create_interaction', choice('nav-1', { title: 'Anders' }))
    expect(other.structured).toEqual({ reason: 'conflict', path: '/requestKey' })
    const stranger = await harness.agent(sessionB, 'run-2')
    const own = await stranger.call('create_interaction', choice('nav-1'))
    expect(own.structured['interactionId']).not.toBe(first.structured['interactionId'])
  })

  it('schließt mit aktueller Revision ohne Zustimmung und weist eine veraltete ab', async () => {
    harness = await startHarness(book())
    const agent = await harness.agent()
    const created = await agent.call('create_interaction', choice('nav-1'))
    const interactionId = created.structured['interactionId']
    const stale = await agent.call('close_interaction', {
      requestKey: 'c-1',
      interactionId,
      revision: 9,
      reason: 'cancelled'
    })
    expect(stale.structured).toEqual({ reason: 'conflict', path: '/revision' })
    const closed = await agent.call('close_interaction', {
      requestKey: 'c-2',
      interactionId,
      revision: 1,
      reason: 'cancelled'
    })
    expect(closed.structured).toMatchObject({ state: 'closed', revision: 2, sequence: 1 })
    const events = await agent.call('get_response', { interactionId, afterSequence: 0, ackThrough: 1 })
    expect(events.structured).toMatchObject({
      cursor: 1,
      acknowledged: 1,
      events: [{ kind: 'closed', payload: { reason: 'cancelled' } }]
    })
    expect((await agent.call('get_capabilities', { majorVersion: 2 })).structured).toEqual({
      reason: 'unsupported',
      path: '/majorVersion'
    })
  })
})
