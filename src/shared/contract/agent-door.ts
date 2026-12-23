/**
 * Vertrag für den Zustand der lokalen Tür (agenten-zugriff/16, Nachtrag zu ADR 0024): lesen und jedem Wechsel folgen,
 * für das Wort „Lokale Tür“ in Einstellungen › MCP-Server. Ohne `clients`: nur Fenster. Mehr gibt es nicht; die Tür
 * öffnet mit der App und endet mit ihr.
 */
import * as v from 'valibot'
import { AGENT_DOOR_CLOSED_REASONS, type AgentDoorState } from '../agent-api/door-state'
import { event, none, request, schemaOf } from './define'

const state = schemaOf<AgentDoorState>()(
  v.variant('state', [
    v.object({ state: v.picklist(['opening', 'open']) }),
    v.object({ state: v.literal('closed'), reason: v.picklist(AGENT_DOOR_CLOSED_REASONS) })
  ])
)

export const agentDoor = {
  /** Der Zustand jetzt. */
  state: request('agent-door.state', { in: none, out: state, reads: true }),
  /** Offen oder zu, nach dem Öffnen; an alle Fenster. */
  stateChanged: event('agent-door.state-changed', state, { role: 'state' })
}
