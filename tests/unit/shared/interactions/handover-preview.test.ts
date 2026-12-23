// Vorschau einer Übergabe über die Agent Inbox (agent-driven-interactions/21, Q29): Ziel, Fassung, Rechte und offene
// Zustellungen stehen fest, bevor etwas geschieht. Die Vorschau ändert die Seite nie.
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { acknowledge } from '@src/shared/interactions/delivery'
import {
  HANDOVER_RIGHTS,
  handoverPreview,
  handoverPreviewSchema,
  type HandoverRecipient
} from '@src/shared/interactions/handover-preview'
import { closeInteraction } from '@src/shared/interactions/interaction'
import { submitResponse } from '@src/shared/interactions/responses'
import { sid } from '../../../fakes/session-id'
import { eid, ok, opened, owner, T0 } from './interactions.testutil'

const reviewer: HandoverRecipient = {
  agent: 'agent:pruefer',
  name: 'Prüfer',
  principal: 'agent:pruefer',
  sessionId: sid('session-r')
}

const answered = () =>
  ok(submitResponse(opened(), { eventId: 'e1', version: 1, kind: 'answer', payload: { optionId: 'pilot' } }, T0))
    .interaction

describe('Vorschau der Übergabe', () => {
  it('nennt Ziel, Fassung, Revision, Rechte und endende Freigaben', () => {
    const interaction = opened()
    const preview = ok(handoverPreview(interaction, reviewer, ['live']))
    expect(preview).toEqual({
      interactionId: interaction.id,
      version: 1,
      revision: interaction.revision,
      recipient: reviewer,
      rights: HANDOVER_RIGHTS,
      released: ['live'],
      outstanding: [],
      carry: false
    })
    expect(v.is(handoverPreviewSchema, preview)).toBe(true)
  })

  it('zeigt unzugestellte Ereignisse und verlangt für sie die Mitnahme', () => {
    const preview = ok(handoverPreview(answered(), reviewer, []))
    expect(preview.outstanding).toEqual([{ sequence: 1, eventId: 'e1', kind: 'answer' }])
    expect(preview.carry).toBe(true)
  })

  it('zählt bestätigte Ereignisse nicht mehr als offen', () => {
    const preview = ok(handoverPreview(ok(acknowledge(answered(), 1)), reviewer, []))
    expect(preview.outstanding).toEqual([])
    expect(preview.carry).toBe(false)
  })

  it('lehnt eine geschlossene Seite und den jetzigen Besitzer ab', () => {
    const closed = ok(closeInteraction(opened(), { revision: 1, reason: 'cancelled' }, eid('c1'))).interaction
    expect(handoverPreview(closed, reviewer, [])).toEqual({ reason: 'closed' })
    const self = { ...reviewer, principal: owner.principal, sessionId: owner.sessionId }
    expect(handoverPreview(opened(), self, [])).toEqual({ reason: 'conflict', path: '/sessionId' })
  })

  it('lässt die Seite unverändert', () => {
    const interaction = answered()
    const before = structuredClone(interaction)
    handoverPreview(interaction, reviewer, ['files'])
    expect(interaction).toEqual(before)
  })
})
