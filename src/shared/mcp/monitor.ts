/**
 * Die Überwachung des MCP-Endpunkts (mcp-server/06, Spec Q4): verbundene Clients und die letzten Aufrufe je Server,
 * nur im Speicher des Hauptprozesses. Ein Eintrag trägt nie Argumente, Ergebnisse oder Inhalte, nur Werkzeug, Zeit,
 * Dauer und *ok* oder einen Grund aus der geschlossenen Menge. Die Gruppe „MCP-Server“ der Einstellungen (Ticket 07)
 * zeigt das Bild.
 */
import { AGENT_API_REASONS } from '../agent-api/define-operation'
import { GLANCE_REASONS, VIEW_REASONS } from '../agent-api/operations/see-what-the-human-sees'
import { INBOX_TOOL_REASONS } from '../agent-inbox/reasons'
import { EXTENSION_TOOL_REASONS } from '../extension-tools/tools'
import type { McpServerName } from './endpoint'

/** So viele Aufrufe hält der Ringpuffer je Server; der älteste fällt zuerst weg. */
export const MCP_CALL_LOG_SIZE = 200

/** Längere Namen von Werkzeugen und Clients kürzt die Überwachung: Sie kommen vom Client und sind beliebig lang. */
export const MCP_MONITOR_NAME_LIMIT = 100

/**
 * Warum ein Aufruf scheiterte. Die Werkzeuggründe der Spec (`folder-missing`, `folder-unexpanded`, `folder-not-open`,
 * Q18) stehen hier; jeder
 * andere Fehler eines Werkzeugs ist `tool-failed`, ein Wurf `call-failed`. Dazu die Gründe der Server: „extensions“
 * (mcp-server/04) mit `EXTENSION_TOOL_REASONS`, darunter `unknown-tool`, und die Inbox (mcp-server/05) mit
 * `INBOX_TOOL_REASONS`, dieselben wie über stdio (`unauthorized` heißt dort: Verbindung nicht freigegeben), und
 * `minimap` (agenten-zugriff/14) mit den allgemeinen Gründen der Agenten-API (`AGENT_API_REASONS`); die eigenen Gründe
 * einer Operation kommen mit ihr dazu.
 */
export const MCP_CALL_REASONS = [
  'folder-missing',
  'folder-unexpanded',
  'folder-not-open',
  'tool-failed',
  'call-failed',
  ...EXTENSION_TOOL_REASONS,
  ...INBOX_TOOL_REASONS,
  ...AGENT_API_REASONS,
  ...VIEW_REASONS,
  ...GLANCE_REASONS
] as const
export type McpCallOutcome = 'ok' | (typeof MCP_CALL_REASONS)[number]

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
