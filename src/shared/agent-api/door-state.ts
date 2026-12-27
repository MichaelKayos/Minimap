/**
 * Der Zustand der lokalen Tür (agenten-zugriff/16, Nachtrag zu ADR 0024), als Wort in Einstellungen › MCP-Server:
 * `opening`, bis sie lauscht (unter Windows mit dem Lauf für die Zugriffsliste 2 bis 3 s), dann `open` oder
 * `closed` mit einem Grund aus einer geschlossenen Menge. Geschlossen antworten CLI `minimap` und der stdio-Server
 * `minimap` nativer Sessions `app-not-running`. Rein: kein Node, kein Electron.
 */

/**
 * Warum die Tür zu ist: Lauschen scheiterte (`listen-failed`), die Zugriffsliste unter Windows ließ sich nicht setzen
 * oder nicht nachweisen (`access-list-failed`, die Tür scheitert geschlossen), oder die Datei der Tür ließ sich nicht
 * schreiben (`file-failed`).
 */
export const AGENT_DOOR_CLOSED_REASONS = ['listen-failed', 'access-list-failed', 'file-failed'] as const
export type AgentDoorClosedReason = (typeof AGENT_DOOR_CLOSED_REASONS)[number]

export type AgentDoorState = { state: 'opening' | 'open' } | { state: 'closed'; reason: AgentDoorClosedReason }

export type AgentDoorStateName = AgentDoorState['state']
