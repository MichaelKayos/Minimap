/**
 * Ereignis des MCP-Endpunkts (architecture/135, vorher der Kanal `mcp-endpoint.token-changed`): Ursprung ist
 * `main/app/mcp-endpoint-parts.ts`. Die Nutzlast ist leer: Der Token selbst geht nie in ein Ereignis, nur auf Anfrage
 * (`mcp-endpoint.token`) an ein Fenster (Q9, Q24). Mit `defineEvents`, weil es keine Felder hat: So ist die Nutzlast
 * `Record<never, never>`, nicht `{}`.
 */
import { inGroup } from './define'
import { defineEvents } from './define-events'

export const mcpEndpointEvents = inGroup(
  'app',
  defineEvents('mcp-endpoint', {
    'token-renewed': {
      summary: 'The token of the MCP endpoint on this computer was renewed; open connections with the old token end.'
    }
  })
)
