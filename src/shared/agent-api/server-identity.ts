/**
 * Name und Stand des Servers `minimap` und die Variable mit der Adresse der Tür, ohne das MCP-Gesicht
 * (`mcp-face.ts`) und seine Pakete. So erreicht der Katalog der CLI-Aufrufe (`shared/cli-calls`) über den Vertrag
 * den Preload in der Sandbox, ohne `@valibot/to-json-schema` mitzuziehen; dort gibt es kein `require` für Pakete.
 */
import { AGENT_API_VERSION } from './define-operation'

/** Der Name des Servers in `serverInfo` und sein Stand. */
export const AGENT_API_SERVER = { name: 'minimap', version: AGENT_API_VERSION } as const

/**
 * Die Variable mit der Adresse der Tür. Ohne sie liest die CLI die Adresse aus der Datei der App
 * (`AGENT_DOOR_FILE` unter den Nutzerdaten); gesetzt ist sie etwa für ein eigenes Profil (`npm run live`).
 */
export const AGENT_DOOR_VARIABLE = 'MINIMAP_AGENT_DOOR'
