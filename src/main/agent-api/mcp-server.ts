/**
 * Der Server `minimap` am MCP-Endpunkt (agenten-zugriff/14): Werkzeuge und Antworten aus dem Katalog
 * (`shared/agent-api/mcp-face.ts`), jeder Aufruf durch das Tor (`./gate.ts`). Den Aufrufer erkennt `callerOf` aus dem
 * Werkzeugaufruf (Kopfzeilen, Token; Ticket 15). Eingehängt wird er im Zusammenbau, solange sein Schalter
 * `mcpServerMinimap` an ist (`src/main/app/agent-api-parts.ts`).
 *
 * `tools/list` nennt, was der Aufrufer sieht: ohne die Operationen einer Erweiterung, die für seine Umgebung aus ist
 * (agenten-zugriff/24).
 *
 * Auch eine unpassende Eingabe und ein unbekanntes Werkzeug kommen als `isError` mit Grund, nicht als Fehler des
 * Protokolls (`-32602`): Der Port `McpToolServer` wirft nie, und das Modell kann so selbst nachbessern.
 */
import { agentApiReply, agentApiTools, operationOfTool } from '../../shared/agent-api/mcp-face'
import { AGENT_API_SERVER } from '../../shared/agent-api/server-identity'
import type { McpToolServer } from '../ports/mcp-endpoint'
import type { AgentApiGate, CallerOf } from './gate'

interface MinimapServerParts {
  gate: Pick<AgentApiGate, 'answer' | 'available' | 'onAvailableChange' | 'operations'>
  callerOf: CallerOf
}

export function minimapMcpServer(parts: MinimapServerParts): McpToolServer {
  return {
    ...AGENT_API_SERVER,
    tools: (asker) => agentApiTools(parts.gate.available(asker ? parts.callerOf(asker) : { reason: 'no-caller' })),
    onToolsChanged: (listener) => parts.gate.onAvailableChange(listener),
    async call(call) {
      const operation = operationOfTool(parts.gate.operations, call.tool)
      const answer = await parts.gate.answer({
        // Ein unbekannter Name nennt keine Operation; `view.show` statt `view_show` auch nicht.
        operation: operation?.id ?? '',
        caller: parts.callerOf(call),
        input: call.arguments,
        folder: call.folder,
        signal: call.signal
      })
      return agentApiReply(answer)
    }
  }
}
