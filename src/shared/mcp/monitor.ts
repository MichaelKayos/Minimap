/**
 * Die Überwachung des MCP-Endpunkts (mcp-server/06, Spec Q4): verbundene Clients und die letzten Aufrufe je Server,
 * nur im Speicher des Hauptprozesses. Ein Eintrag trägt nie Argumente, Ergebnisse oder Inhalte, nur Werkzeug, Zeit,
 * Dauer und *ok* oder einen Grund aus der geschlossenen Menge. Die Gruppe „MCP-Server“ der Einstellungen (Ticket 07)
 * zeigt das Bild.
 */
import { AGENT_OPERATIONS } from '../agent-api/catalog'
import { AGENT_API_REASONS } from '../agent-api/define-operation'
import type { McpServerName } from './endpoint'
import { SERVER_REASONS } from './server-reasons'

/** So viele Aufrufe hält der Ringpuffer je Server; der älteste fällt zuerst weg. */
export const MCP_CALL_LOG_SIZE = 200

/** Längere Namen von Werkzeugen und Clients kürzt die Überwachung: Sie kommen vom Client und sind beliebig lang. */
export const MCP_MONITOR_NAME_LIMIT = 100

/**
 * Die Gründe der Server (`./server-reasons.ts`), dazu die allgemeinen Gründe der Agenten-API und die jeder Operation,
 * auch die der Kern-Erweiterungen.
 */
export const MCP_CALL_REASONS: readonly string[] = [
  ...new Set([
    ...SERVER_REASONS,
    ...AGENT_API_REASONS,
    ...AGENT_OPERATIONS.flatMap(({ reasons }) => Object.keys(reasons))
  ])
]

/** *ok* oder ein Grund aus `MCP_CALL_REASONS`. Die Menge steht erst zur Laufzeit fest; der Vertrag prüft sie. */
export type McpCallOutcome = string

/** Ein Aufruf im Protokoll: `at` ist der Beginn (ms seit 1970), `durationMs` die Dauer bis zur Antwort. */
export interface McpCallEntry {
  tool: string
  at: number
  durationMs: number
  outcome: McpCallOutcome
}

/**
 * Ein verbundener Client: Name und Version aus `clientInfo` der Initialisierung, `null` ohne (*unbekannter Client*),
 * seit wann verbunden (ms seit 1970) und die Zahl seiner Aufrufe. `id` ist nur ein Schlüssel für die Liste, nicht die
 * MCP-Sitzung.
 */
export interface McpClientEntry {
  id: number
  server: McpServerName
  name: string | null
  version: string | null
  since: number
  calls: number
}

/** Was ein Server tut: eingehängt oder nicht, seine Werkzeuge, alle Aufrufe seit dem Start der App und die letzten. */
export interface McpServerActivity {
  mounted: boolean
  tools: string[]
  callCount: number
  /** Neueste zuerst, höchstens `MCP_CALL_LOG_SIZE`. */
  calls: McpCallEntry[]
}

export interface McpMonitorSnapshot {
  clients: McpClientEntry[]
  servers: Record<McpServerName, McpServerActivity>
}
