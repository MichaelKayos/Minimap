import type { AgentApiHandlerParts } from '@src/main/agent-api'
import type { AutopilotProposals } from '@src/main/ports/autopilot-proposals'

/** Teile der Agenten-API ohne den Dienst der Vorschläge, wie vor den Routen: `autopilots.*` ist `unavailable`. */
export const noProposals: AgentApiHandlerParts['autopilots'] = { proposals: () => undefined, nameOf: () => 'niemand' }

/** Ein Dienst mit dem einen offenen Vorschlag `id`; er antwortet jedem Aufruf mit demselben Wert. */
export function oneProposal(id: string): AgentApiHandlerParts['autopilots'] {
  const trigger = { kind: 'event', event: 'ticket.moved', where: { to: 'done' } } as const
  const service: AutopilotProposals = {
    events: () => ({
      events: [{ event: 'ticket.moved', summary: 'Ein Ticket hat die Spalte gewechselt.', fields: [{ name: 'to' }] }]
    }),
    overview: async () => ({ autopilots: [], templates: [], workflows: [], proposals: [] }),
    environmentOf: () => undefined,
    propose: async (_environment, { name: proposer }, { name }) => ({
      id,
      revision: 1,
      name,
      proposer,
      source: { kind: 'template', id: 'pruefen' },
      trigger,
      parallel: 1
    }),
    withdraw: (_environment, _proposer, asked) => (asked === id ? { ok: true } : { reason: 'not-found' })
  }
  return { proposals: () => service, nameOf: () => 'Codex' }
}
