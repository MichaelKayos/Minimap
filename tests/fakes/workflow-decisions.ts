/**
 * Ersatz für den Port `WorkflowDecisions` (agent-driven-interactions/22): eine Entscheidung im Speicher statt der
 * Interaktionsseiten, ohne Session, Gast oder Hintergrundauftrag. Die Übergänge kommen aus denselben reinen
 * Funktionen wie im Controller (`submitResponse`, `expireIfDue`, `closeInteraction`, `handOver`), das Urteil aus
 * dem echten Adapter `createWorkflowDecisions`.
 *
 * Steuerung: `answer(optionId)`, `correct(optionId)` (ersetzt das jüngste Ergebnis), `custom(text)`, `decline()`, `close()`, `handOver()`, `expire()` (die Uhr springt
 * auf das Ablaufdatum), `calls` zählt die Abfragen.
 */
import * as v from 'valibot'
import { createWorkflowDecisions } from '@src/main/interaction-frame'
import type { WorkflowDecisions } from '@src/main/ports/workflow-decisions'
import { handOver } from '@src/shared/interactions/handover'
import { interactionEventIdSchema, interactionIdSchema } from '@src/shared/interactions/ids'
import {
  closeInteraction,
  expireIfDue,
  openInteraction,
  readCreateRequest,
  type Interaction
} from '@src/shared/interactions/interaction'
import { submitResponse } from '@src/shared/interactions/responses'
import { sid } from './session-id'

export interface FakeDecisions {
  port: WorkflowDecisions
  calls: number
  answer(optionId: string): void
  correct(optionId: string): void
  custom(text: string): void
  decline(): void
  close(): void
  handOver(): void
  expire(): void
  current(): Interaction
}

const T0 = Date.parse('2026-12-20T10:00:00Z')

export function createFakeDecisions(environmentId: string, id = 'release-1'): FakeDecisions {
  let clock = T0
  let events = 0
  const request = readCreateRequest({
    requestKey: 'k-' + id,
    content: {
      type: 'choice',
      question: 'Freigeben?',
      options: [
        { id: 'yes', label: 'Freigeben' },
        { id: 'no', label: 'Nicht freigeben' }
      ]
    },
    expiresAt: new Date(T0 + 60_000).toISOString()
  })
  if ('reason' in request) throw new Error('Ungültige Testdaten: ' + request.reason)
  const owner = { environmentId, principal: 'claude:run-1', sessionId: sid('session-a') }
  let interaction = openInteraction(v.parse(interactionIdSchema, id), owner, request)
  const eventId = () => v.parse(interactionEventIdSchema, 'e' + String(++events))
  function submit(kind: string, payload: Record<string, unknown>, supersedes?: string) {
    const raw = { eventId: eventId(), version: interaction.version, kind, payload, ...(supersedes && { supersedes }) }
    const result = submitResponse(interaction, raw, clock)
    if ('reason' in result) throw new Error('Antwort abgewiesen: ' + result.reason)
    interaction = result.interaction
  }
  const fake: FakeDecisions = {
    port: {
      verdict: async (...args) => {
        fake.calls++
        return decisions.verdict(...args)
      }
    },
    calls: 0,
    answer: (optionId) => submit('answer', { optionId }),
    correct(optionId) {
      const last = interaction.events.findLast((event) =>
        ['answer', 'correction', 'custom_answer'].includes(event.kind)
      )
      if (!last) throw new Error('Kein Ergebnis zum Korrigieren')
      submit('correction', { answer: { optionId } }, last.eventId)
    },
    custom: (text) => submit('custom_answer', { text }),
    decline: () => submit('declined', {}),
    close() {
      const closed = closeInteraction(interaction, { revision: interaction.revision, reason: 'cancelled' }, eventId())
      if ('reason' in closed) throw new Error('Schließen abgewiesen: ' + closed.reason)
      interaction = closed.interaction
    },
    handOver() {
      const handed = handOver(interaction, { principal: 'agent:pruefer', sessionId: sid('session-c') }, true)
      if ('reason' in handed) throw new Error('Übergabe abgewiesen: ' + handed.reason)
      interaction = handed
    },
    expire() {
      clock = T0 + 60_000
      interaction = expireIfDue(interaction, clock, eventId())?.interaction ?? interaction
    },
    current: () => interaction
  }
  const decisions = createWorkflowDecisions({ interactionsOf: () => [interaction], now: () => clock })
  return fake
}
