// Kriterium 2: Tests mit kontrollierter Uhr trennen wait-Frist, optionalen Ablauf und unbegrenzte Fragen.
// Zwei offene Fragen derselben Session bleiben unabhängig.
import { describe, expect, it } from 'vitest'
import { createInBook, EMPTY_BOOK, ownInteraction, storeInteraction } from '@src/shared/interactions/book'
import { nextView, waitDeadline, waitStep } from '@src/shared/interactions/delivery'
import { closeInteraction, expireIfDue, isDue } from '@src/shared/interactions/interaction'
import { submitResponse } from '@src/shared/interactions/responses'
import { choiceArgs, eid, iid, ok, opened, owner, present, T0 } from './interactions.testutil'

const HOUR = 3_600_000
const YEAR = 365 * 24 * HOUR
const answer = { eventId: 'e1', version: 1, kind: 'answer', payload: { optionId: 'pilot' } }

describe('wait-Frist', () => {
  it('liefert nach Ablauf der Frist pending mit unverändertem Stand, keine Antwort und keinen Ablauf', () => {
    const interaction = opened({ ...choiceArgs, waitMs: 15_000 })
    const deadline = waitDeadline(T0, 15_000)
    expect(waitStep(interaction, 0, { now: T0 + 14_999, deadline })).toEqual({ kind: 'waiting' })
    const step = waitStep(interaction, 0, { now: deadline, deadline })
    expect(step).toEqual({
      kind: 'pending',
      view: { interactionId: 'i7', version: 1, revision: 1, state: 'pending', cursor: 0 }
    })
    expect(expireIfDue(interaction, deadline, eid('x1'))).toBeUndefined()
    expect(interaction).toMatchObject({ state: 'pending', revision: 1, events: [] })
  })

  it('antwortet mit waitMs 0 sofort', () => {
    const interaction = opened()
    expect(waitStep(interaction, 0, { now: T0, deadline: waitDeadline(T0, 0) })).toMatchObject({ kind: 'pending' })
  })

  it('liefert eine Antwort, die während der Frist kommt, sofort mit ihrer Sequenz als Cursor', () => {
    const answered = ok(submitResponse(opened(), answer, T0 + 1_000)).interaction
    const step = waitStep(answered, 0, { now: T0 + 1_000, deadline: waitDeadline(T0, 15_000) })
    expect(step).toMatchObject({ kind: 'ready', view: { state: 'answered', cursor: 1, event: { eventId: 'e1' } } })
  })

  it('bleibt nach vielen abgelaufenen Wartefristen offen und beantwortbar', () => {
    let interaction = opened()
    for (let round = 0; round < 5; round += 1) {
      const start = T0 + round * 30_000
      expect(waitStep(interaction, 0, { now: start + 30_000, deadline: waitDeadline(start, 30_000) })).toMatchObject({
        kind: 'pending'
      })
    }
    interaction = ok(submitResponse(interaction, answer, T0 + 10 * 30_000)).interaction
    expect(interaction.state).toBe('answered')
  })

  it('weist einen Cursor hinter der letzten Sequenz ab', () => {
    expect(waitStep(opened(), 1, { now: T0, deadline: T0 })).toEqual({ reason: 'conflict', path: '/afterSequence' })
    expect(nextView(opened(), -1)).toEqual({ reason: 'invalid_input', path: '/afterSequence' })
  })
})

describe('optionaler Ablauf', () => {
  const expiring = () => opened({ ...choiceArgs, expiresAt: '2026-12-17T11:00:00Z' })

  it('läuft erst ab genau expiresAt ab, mit genau einem Ereignis expired', () => {
    const interaction = expiring()
    expect(isDue(interaction, T0 + HOUR - 1)).toBe(false)
    expect(expireIfDue(interaction, T0 + HOUR - 1, eid('x1'))).toBeUndefined()
    const expired = expireIfDue(interaction, T0 + HOUR, eid('x1'))
    expect(expired?.event).toEqual({
      contract: 1,
      interactionId: 'i7',
      version: 1,
      sequence: 1,
      eventId: 'x1',
      kind: 'expired',
      payload: {}
    })
    expect(expired?.interaction).toMatchObject({ state: 'expired', revision: 2 })
    expect(expireIfDue(present(expired).interaction, T0 + 2 * HOUR, eid('x2'))).toBeUndefined()
  })

  it('weist eine Antwort nach dem Ablaufdatum mit expired ab, auch bevor expired angehängt ist', () => {
    expect(submitResponse(expiring(), answer, T0 + HOUR)).toEqual({ reason: 'expired' })
    expect(ok(submitResponse(expiring(), answer, T0 + HOUR - 1)).interaction.state).toBe('answered')
  })

  it('lässt eine beantwortete Frage nicht mehr ablaufen', () => {
    const answered = ok(submitResponse(expiring(), answer, T0)).interaction
    expect(expireIfDue(answered, T0 + HOUR, eid('x1'))).toBeUndefined()
  })

  it('liefert das Ereignis expired über wait wie jedes andere', () => {
    const expired = present(expireIfDue(expiring(), T0 + HOUR, eid('x1'))).interaction
    expect(waitStep(expired, 0, { now: T0 + HOUR, deadline: T0 + HOUR + 15_000 })).toMatchObject({
      kind: 'ready',
      view: { state: 'expired', cursor: 1, event: { kind: 'expired' } }
    })
    expect(waitStep(expired, 1, { now: T0 + HOUR, deadline: T0 + HOUR + 15_000 })).toMatchObject({
      kind: 'pending',
      view: { state: 'expired', cursor: 1 }
    })
  })
})

describe('unbegrenzte Frage', () => {
  it('hat ohne expiresAt keine Frist und bleibt auch nach einem Jahr offen', () => {
    const interaction = opened()
    expect(interaction).not.toHaveProperty('expiresAt')
    expect(isDue(interaction, T0 + YEAR)).toBe(false)
    expect(expireIfDue(interaction, T0 + YEAR, eid('x1'))).toBeUndefined()
    expect(ok(submitResponse(interaction, answer, T0 + YEAR)).interaction.state).toBe('answered')
  })
})

describe('zwei offene Fragen einer Session', () => {
  const ids = ['i1', 'i2']
  const newId = () => iid(ids.shift() ?? 'zz')
  const second = {
    requestKey: 'release-2',
    content: { ...choiceArgs.content, question: 'Wann starten?' },
    expiresAt: '2026-12-17T11:00:00Z'
  }

  it('haben eigene IDs, Fassungen, Sequenzen und Fristen', () => {
    const first = ok(createInBook(EMPTY_BOOK, owner, choiceArgs, { now: T0, newId }))
    const both = ok(createInBook(first.book, owner, second, { now: T0, newId }))
    const one = ok(ownInteraction(both.book, owner, iid('i1')))
    const two = ok(ownInteraction(both.book, owner, iid('i2')))

    const answered = ok(submitResponse(one, answer, T0 + 1))
    let book = storeInteraction(both.book, answered.interaction)
    expect(ok(ownInteraction(book, owner, iid('i2')))).toEqual(two)

    const expired = present(expireIfDue(two, T0 + HOUR, eid('x1')))
    book = storeInteraction(book, expired.interaction)
    expect(ok(ownInteraction(book, owner, iid('i1')))).toEqual(answered.interaction)
    expect(answered.event).toMatchObject({ interactionId: 'i1', sequence: 1 })
    expect(expired.event).toMatchObject({ interactionId: 'i2', sequence: 1 })
  })

  it('schließt eine, ohne die andere zu berühren', () => {
    const one = opened(choiceArgs, 'i1')
    const two = opened(second, 'i2')
    const closed = ok(closeInteraction(one, { revision: 1, reason: 'superseded' }, eid('c1')))
    expect(closed.interaction.state).toBe('closed')
    expect(ok(submitResponse(two, { ...answer, eventId: 'e9' }, T0)).interaction.state).toBe('answered')
  })
})
