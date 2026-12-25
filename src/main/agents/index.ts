/** Einstieg der Agenten-Laufzeit; nur der Zusammenbau (`src/main/app/`) importiert ihn, alle anderen den Port `MinimapAgents`. */
export { createAgentRuntime, revisionOf, type AgentOperations, type AgentRuntime } from './runtime'
