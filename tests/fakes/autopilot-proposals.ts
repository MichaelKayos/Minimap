import type { AgentApiHandlerParts } from '@src/main/agent-api'

/** Teile der Agenten-API ohne den Dienst der Vorschläge, wie vor den Routen: `autopilots.*` ist `unavailable`. */
export const noProposals: AgentApiHandlerParts['autopilots'] = { proposals: () => undefined, nameOf: () => 'niemand' }
