// Kriterium 1: Valibot prüft v1-Umschläge und geschlossene Gründe.
import envelopes from '@fixtures/agent-driven-interactions/envelopes.json'
import { describe, expect, it } from 'vitest'
import { EVENT_KINDS, readEvent } from '@src/shared/interactions/events'
import { CLOSE_REASONS, INTERACTION_REASONS } from '@src/shared/interactions/reasons'

describe('geschlossene Gründe und Arten', () => {
  it('kennt genau die neun Fehlergründe aus vertrag.md', () => {
    expect(INTERACTION_REASONS).toEqual([
      'invalid_input',
      'unsupported',
      'unauthorized',
      'unavailable',
      'conflict',
      'expired',
      'closed',
      'limit_exceeded',
      'check_failed'
    ])
  })

  it('kennt genau die neun Ereignisarten des Umschlags', () => {
    expect(EVENT_KINDS).toEqual([
      'quiz_result',
      'answer',
      'custom_answer',
      'request',
      'feedback',
      'correction',
      'declined',
      'expired',
      'closed'
    ])
  })

  it('schließt nur mit einem Grund aus dem festen Katalog', () => {
    expect(CLOSE_REASONS).toEqual(['cancelled', 'superseded', 'answered_elsewhere', 'session_ended'])
  })
})

describe('v1-Umschlag (fixtures/agent-driven-interactions/envelopes.json)', () => {
  it.each(envelopes.valid.map((row) => [row.name, row.event] as const))('liest %s', (_name, event) => {
    expect(readEvent(event)).toEqual(event)
  })

  it.each(envelopes.invalid.map((row) => [row.name, row] as const))('weist ab: %s', (_name, row) => {
    expect(readEvent(row.event)).toEqual({ reason: row.reason, path: row.path })
  })

  it('weist einen eigenen Text über 2.000 Zeichen ab und nimmt genau 2.000 an', () => {
    const event = (text: string) => ({
      contract: 1,
      interactionId: 'i7',
      version: 1,
      sequence: 1,
      eventId: 'e1',
      kind: 'custom_answer',
      payload: { text }
    })
    expect(readEvent(event('x'.repeat(2_000)))).toEqual(event('x'.repeat(2_000)))
    expect(readEvent(event('x'.repeat(2_001)))).toEqual({ reason: 'invalid_input', path: '/payload/text' })
  })

  it('weist ein zu großes Ereignis mit limit_exceeded ab', () => {
    const payload = { blob: 'x'.repeat(70_000) }
    const event = { contract: 1, interactionId: 'i7', version: 1, sequence: 1, eventId: 'e1', kind: 'answer', payload }
    expect(readEvent(event)).toEqual({ reason: 'limit_exceeded', path: '' })
  })

  it('weist einen Umschlag ab, der kein Objekt ist', () => {
    expect(readEvent([])).toEqual({ reason: 'invalid_input', path: '' })
  })
})
