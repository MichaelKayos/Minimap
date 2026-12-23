/**
 * Der Katalog der Agenten-API (agenten-zugriff/14, ADR 0034): jede Operation einmal, nach Anwendungsfällen. Das
 * Werkzeug des MCP-Servers `minimap` (`./mcp-face.ts`) und der Befehl der CLI (Ticket 16) entstehen daraus; den
 * Handler je Operation verlangt das Register im Hauptprozess (`src/main/agent-api/handlers.ts`) beim Übersetzen.
 *
 * Anwendungsfall 1: `view.windows` und `view.show` (agenten-zugriff/08), `view.capture` (agenten-zugriff/09). Eine neue
 * Operation folgt dem Rezept `docs/howto/neue-operation-der-agenten-api.md`.
 */
import type { AgentOperation, ReasonOf } from './define-operation'
import { viewCapture, viewShow, viewWindows } from './operations/see-what-the-human-sees'

/** Alle Operationen; die Reihenfolge ist die von `tools/list`. */
export const AGENT_OPERATIONS = [viewWindows, viewShow, viewCapture] as const satisfies readonly AgentOperation[]

export type AgentOperations = typeof AGENT_OPERATIONS

/** Jeder Grund, den eine Operation des Katalogs geben kann: ihre eigenen und die allgemeinen. */
export type AgentCatalogReason = ReasonOf<AgentOperations[number]>
