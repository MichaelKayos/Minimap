/**
 * Fremde Sessions, Läufe und Principals am Controller auf dem Buch (agent-driven-interactions/02): Eine bekannte ID ist
 * für sie dasselbe wie eine unbekannte.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createBookController } from '@src/main/interaction-mcp'
import { eventIdFrom, interactionIdFrom } from '@src/shared/interactions/ids'
import { choice, sessionA, sessionB, startHarness, type Harness } from './harness'

let harness: Harness

beforeEach(async () => {
  let ids = 0
  let events = 0
  const book = createBookController({
    now: Date.now,
    newId: () => interactionIdFrom(`i${++ids}`)!,
    newEventId: () => eventIdFrom(`e${++events}`)!
  })
  harness = await startHarness(book)
})

afterEach(() => harness.dispose())

describe('Fremde Principals', () => {
  it('ein fremder Lauf kann eine bekannte ID weder lesen noch beantworten, wie bei einer unbekannten', async () => {
    const owner = await harness.agent()
    const created = await owner.call('create_interaction', choice('nav-1'))
    const id = created.structured['interactionId']
    const stranger = await harness.agent(sessionB, 'run-2')
    const unknown = { reason: 'unauthorized', path: '/interactionId' }
    const attempts: [string, Record<string, unknown>][] = [
      ['get_state', { interactionId: id }],
      ['get_response', { interactionId: id, afterSequence: 0 }],
      ['wait_for_response', { interactionId: id, afterSequence: 0, waitMs: 50 }],
      ['update_interaction', { requestKey: 'x-1', interactionId: id, baseVersion: 1, content: { type: 'note' } }],
      ['close_interaction', { requestKey: 'x-2', interactionId: id, revision: 1, reason: 'cancelled' }]
    ]
    for (const [name, args] of attempts) {
      const foreign = await stranger.call(name, args)
      const missing = await stranger.call(name, { ...args, interactionId: 'gibt-es-nicht' })
      expect(foreign, name).toEqual({ isError: true, structured: unknown, text: JSON.stringify(unknown) })
      expect(missing, name).toEqual(foreign)
    }
    expect((await stranger.call('list_interactions')).structured).toEqual({ interactions: [] })
    expect((await owner.call('get_state', { interactionId: id })).structured).toMatchObject({
      state: 'pending',
      sequence: 0
    })
  })

  it('ein anderer Principal in derselben Session und Umgebung kann die ID weder lesen noch ändern noch auflisten', async () => {
    const owner = await harness.agent()
    const created = await owner.call('create_interaction', choice('nav-1'))
    const id = created.structured['interactionId']
    const other = await harness.agent(sessionA, 'run-1', 'codex')
    const { sessionId, environmentId } = owner.caller
    expect(other.caller).toMatchObject({ sessionId, environmentId, principal: 'codex' })
    const unknown = { reason: 'unauthorized', path: '/interactionId' }
    for (const [name, args] of [
      ['get_state', { interactionId: id }],
      ['get_response', { interactionId: id, afterSequence: 0 }],
      ['close_interaction', { requestKey: 'x-1', interactionId: id, revision: 1, reason: 'cancelled' }]
    ] as const) {
      expect((await other.call(name, args)).structured, name).toEqual(unknown)
    }
    expect((await other.call('list_interactions')).structured).toEqual({ interactions: [] })
    expect((await owner.call('get_state', { interactionId: id })).structured).toMatchObject({ state: 'pending' })
  })
})
