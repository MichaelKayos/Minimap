/**
 * Was der Abschnitt *Client-Tokens* aus den Tokens macht (agenten-zugriff/15, Q3): ob ein Name taugt und der Eintrag
 * für einen fremden Client. Der Eintrag nennt nur Variablen (ADR 0028), nie das Token selbst; der Client erweitert
 * `${MINIMAP_MCP_TOKEN}` und `${MINIMAP_CLIENT_TOKEN}` beim Start aus seiner Umgebung.
 */
import * as v from 'valibot'
import { CLIENT_ENTRY_HEADERS, clientTokenNameSchema } from '../../../shared/agent-api/caller-tokens'
import { MCP_ENDPOINT_HOST, mcpServerPath } from '../../../shared/mcp/endpoint'

/** Ob „Anlegen“ mit diesem Namen geht: nicht leer, höchstens 80 Zeichen nach dem Kürzen. */
export const clientNameValid = (name: string): boolean => v.is(clientTokenNameSchema, name)

/** Der Eintrag für `.mcp.json` eines fremden Clients, für den Server `minimap` am Endpunkt dieses Rechners. */
export function clientEntrySnippet(port: number): string {
  const entry = {
    type: 'http',
    url: `http://${MCP_ENDPOINT_HOST}:${port}${mcpServerPath('minimap')}`,
    headers: CLIENT_ENTRY_HEADERS
  }
  return JSON.stringify({ mcpServers: { minimap: entry } }, null, 2)
}
