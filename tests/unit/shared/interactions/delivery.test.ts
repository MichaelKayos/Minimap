// Abruf und Bestätigung (vertrag.md, Zuständigkeit der Versionen): Lesen quittiert nichts, ackThrough bestätigt
// nur lückenlos, eine erneute Zustellung trägt dieselbe eventId.
import { describe, expect, it } from 'vitest'
import { acknowledge, deliveryStatus, deliveryStep, nextView, readEvents } from '@src/shared/interactions/delivery'
import type { Interaction } from '@src/shared/interactions/interaction'
import { submitResponse } from '@src/shared/interactions/responses'
import { ok, opened, T0 } from './interactions.testutil'

/** Eine Frage mit Rückfrage (1), Kommentar (2) und Antwort (3). */
function withThree(): Interaction {
  const steps = [
    { eventId: 'r1', version: 1, kind: 'request', payload: { action: 'research' } },
    { eventId: 'f1', version: 1, kind: 'feedback', payload: { anchor: 'option:all', comment: 'Wer genau?' } },
    { eventId: 'e1', version: 1, kind: 'answer', payload: { optionId: 'pilot' } }
  ]
  return steps.reduce((interaction, step) => ok(submitResponse(interaction, step, T0)).interaction, opened())
}

describe('Abruf', () => {
  it('liefert die Ereignisse in Reihenfolge und quittiert nichts', () => {
    const interaction = withThree()
    const page = ok(readEvents(interaction, 0))
    expect(page.events.map((event) => event.sequence)).toEqual([1, 2, 3])
    expect(page).toMatchObject({ cursor: 3, acknowledged: 0 })
    expect(page.interaction).toBe(interaction)
  })

  it('liefert bei erneutem Abruf dieselben Ereignisse mit denselben eventIds', () => {
    const interaction = withThree()
    expect(ok(readEvents(interaction, 1)).events).toEqual(ok(readEvents(interaction, 1)).events)
    expect(ok(readEvents(interaction, 1)).events.map((event) => event.eventId)).toEqual(['f1', 'e1'])
  })

  it('setzt den Cursor bei leerem Abruf nicht weiter', () => {
    expect(ok(readEvents(withThree(), 3))).toMatchObject({ events: [], cursor: 3 })
    expect(ok(readEvents(opened(), 0))).toMatchObject({ events: [], cursor: 0 })
  })

  it('liefert über wait genau das nächste Ereignis, auch wenn die Frage offen bleibt', () => {
    const interaction = withThree()
    expect(ok(nextView(interaction, 0))).toMatchObject({ cursor: 1, state: 'answered', event: { kind: 'request' } })
    expect(ok(nextView(interaction, 2))).toMatchObject({ cursor: 3, event: { kind: 'answer', eventId: 'e1' } })
    expect(ok(nextView(interaction, 3))).toEqual({
      interactionId: 'i7',
      version: 1,
      revision: 4,
      state: 'answered',
      cursor: 3
    })
  })
})

describe('Bestätigung', () => {
  it('bestätigt lückenlos bis ackThrough; ein kleinerer Wert ändert nichts', () => {
    const acked = ok(acknowledge(withThree(), 2))
    expect(acked.acknowledged).toBe(2)
    expect(ok(acknowledge(acked, 1))).toBe(acked)
    expect(ok(acknowledge(acked, 3)).acknowledged).toBe(3)
  })

  it('weist eine Bestätigung über die letzte Sequenz hinaus ab', () => {
    expect(acknowledge(withThree(), 4)).toEqual({ reason: 'conflict', path: '/ackThrough' })
    expect(acknowledge(withThree(), 1.5)).toEqual({ reason: 'invalid_input', path: '/ackThrough' })
  })

  it('hält unbestätigte Ereignisse über get_response abrufbar', () => {
    const page = ok(readEvents(withThree(), 0, 1))
    expect(page.acknowledged).toBe(1)
    expect(ok(readEvents(page.interaction, 1)).events.map((event) => event.eventId)).toEqual(['f1', 'e1'])
  })

  it('ändert weder Revision noch Ereignisse', () => {
    const interaction = withThree()
    const acked = ok(acknowledge(interaction, 3))
    expect(acked.revision).toBe(interaction.revision)
    expect(acked.events).toBe(interaction.events)
  })

  it('weist bei get_response eine ungültige Bestätigung ab', () => {
    expect(readEvents(withThree(), 0, 9)).toEqual({ reason: 'conflict', path: '/ackThrough' })
    expect(readEvents(withThree(), 'x')).toEqual({ reason: 'invalid_input', path: '/afterSequence' })
  })
})

describe('Stand und nächster Schritt eines Zustellauftrags (Q28)', () => {
  it('unterscheidet wartenden Lauf, angebotenen und nie abgeholten Auftrag', () => {
    expect(deliveryStatus(0, true)).toBe('waiting')
    expect(deliveryStatus(2, false)).toBe('offered')
    expect(deliveryStatus(0, false)).toBe('outstanding')
  })

  it('startet einen Lauf nur mit Erlaubnis, stellt aktiv nur zu, wo der Provider das kann, und lässt einen wartenden Lauf in Ruhe', () => {
    const none = { canPush: false, permitsRun: false }
    expect(deliveryStep('outstanding', none)).toBe('outstanding')
    expect(deliveryStep('offered', none)).toBe('outstanding')
    expect(deliveryStep('outstanding', { ...none, permitsRun: true })).toBe('start-run')
    expect(deliveryStep('outstanding', { canPush: true, permitsRun: true })).toBe('push')
    expect(deliveryStep('waiting', { canPush: true, permitsRun: true })).toBe('none')
  })
})
