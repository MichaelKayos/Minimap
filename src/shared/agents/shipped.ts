/**
 * Der mitgelieferte Agent „Minimap“ als Daten im Paket der App (agents-actors-and-personas/71, M6, E152). Seine Äste:
 *
 * 1. Ein Gedanke ist beendet: seine Antwort zustellen, oder den Grund, wenn er scheiterte. Vor dem Denken, damit eine
 *    fertige Antwort nie hinter den nächsten Gedanken gerät (Spike 70, Z7 und Z9).
 * 2. Eine Nachricht ist unbeantwortet, kein Big-Brain verbunden: Ansicht lesen, damit und mit dem Angebot antworten.
 * 3. Eine Nachricht ist unbeantwortet, Big-Brain verbunden: Ansicht lesen, dann denken. Lässt sich die Ansicht nicht
 *    lesen, denkt er ohne sie.
 * 4. Sonst warten.
 *
 * Der Ast „Mensch schreibt: warten“ aus dem Entwurf fehlt: Die Inbox meldet heute kein Tippen.
 */
import { SHIPPED_AGENT_ID, SHIPPED_AGENT_NAME } from '../agent-profiles/shipped-agent'
import type { AgentDefinition, BehaviorNode } from './model'

const tree: BehaviorNode = {
  type: 'selector',
  children: [
    {
      type: 'sequence',
      children: [
        { type: 'fact', predicate: 'thought-ended' },
        {
          type: 'selector',
          children: [
            {
              type: 'sequence',
              children: [
                { type: 'fact', predicate: 'thought-succeeded' },
                { type: 'reply', id: 'answer', template: 'answer' }
              ]
            },
            { type: 'reply', id: 'thought-failed', template: 'thought-failed' }
          ]
        }
      ]
    },
    {
      type: 'sequence',
      children: [
        { type: 'fact', predicate: 'message-unanswered' },
        { type: 'fact', predicate: 'brain-connected', negate: true },
        {
          type: 'selector',
          children: [
            {
              type: 'sequence',
              children: [
                { type: 'read', id: 'view', operation: 'view.show' },
                { type: 'reply', id: 'view-and-offer', template: 'view-and-offer' }
              ]
            },
            { type: 'reply', id: 'offer', template: 'offer' }
          ]
        }
      ]
    },
    {
      type: 'sequence',
      children: [
        { type: 'fact', predicate: 'message-unanswered' },
        { type: 'fact', predicate: 'brain-connected' },
        {
          type: 'selector',
          children: [{ type: 'read', id: 'context-view', operation: 'view.show' }, { type: 'wait' }]
        },
        { type: 'think', id: 'thought' }
      ]
    },
    { type: 'wait' }
  ]
}

export const shippedAgent: AgentDefinition = {
  id: SHIPPED_AGENT_ID,
  name: SHIPPED_AGENT_NAME,
  origin: 'shipped',
  tree
}
