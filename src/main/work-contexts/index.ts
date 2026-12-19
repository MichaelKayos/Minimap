export { createWorkContexts, type WorkContexts } from './work-contexts'
// Versand nativer Aufträge: Grundkontext (58) und Wissensquellen (63) verkettet; Empfänger aus der Bindung.
export { chainGates, recipientOf, withoutContext, type ContextGate } from './sessions'
export type { BoardFacts } from './events'
// Werkzeuge für Arbeitsstände (66): anbieterneutral, für qualifizierte Adapter und später MCP (69).
export { createAgentTools } from './agent-tools'
// Optionaler lokaler MCP-Zugang (69): ausdrücklich aktiviert, an eine Terminal-Session gebunden.
export { createMcpAccess, type McpAccess } from './mcp-access'
// Export der Austauschfassung (67): Dateien der Arbeitskopien über den Port `environmentFiles`.
export type { ExchangeFiles } from './exchange'
