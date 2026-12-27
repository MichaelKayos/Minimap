/**
 * Naht „MCP-Client“ (ollama-integration/11, G12): Verbindungen zu MCP-Servern, die der Nutzer in Minimaps
 * Einstellungen einträgt, für die eigene Schleife von Ollama. Umgesetzt in `adapters/mcp-client/` mit dem MCP-SDK;
 * das Register (`src/main/local-agent/`) kennt nur diese Typen. Wirft nie: Jeder Fehler ist ein `McpReason`.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { McpReason, McpServer } from '../../shared/local-agent/mcp-servers'

/** Ein Werkzeug, wie der Server es nennt; `inputSchema` ist sein JSON Schema, geprüft nur als Objekt. */
export interface McpToolInfo {
  name: string
  description: string
  inputSchema: object
}

/** Was ein Aufruf ergibt: der Text der Antwort; `failed`, wenn der Server `isError` meldet. */
export type McpCallResult = { text: string; failed?: true } | Refused<McpReason>

export interface McpConnection {
  /** Die Werkzeuge des Servers, alle Seiten. */
  tools(): Promise<{ value: McpToolInfo[] } | Refused<McpReason>>
  /** Ruft ein Werkzeug; `signal` bricht ab (`aborted`). */
  call(name: string, input: Readonly<Record<string, unknown>>, signal?: AbortSignal): Promise<McpCallResult>
  /** Ob der Server noch läuft; nach dem Ende des Prozesses oder `close` nicht mehr. */
  open(): boolean
  /** Beendet die Verbindung und den Prozess; mehrfach ohne Wirkung. */
  close(): Promise<void>
}

export interface McpClients {
  /** Startet den Server (stdio im Ordner `cwd`, mit Argumenten statt Shell) oder verbindet sich (HTTP). */
  connect(server: McpServer, cwd: AbsolutePath): Promise<{ value: McpConnection } | Refused<McpReason>>
}
