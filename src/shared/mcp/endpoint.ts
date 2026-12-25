/**
 * Der MCP-Endpunkt (mcp-server/03, Spec Q1, Q3, Q10, Q16): ein lokaler HTTP-Zugang auf `127.0.0.1` und `::1` mit
 * festem Port, ein Pfad je Server. Hier stehen Zustände, Gründe, Grenzen und die reinen Prüfungen von `Host` und Pfad,
 * die Hauptprozess und Oberfläche teilen; der Vergleich des Tokens braucht Node und steht in `src/main/mcp-endpoint/`.
 */

/** Die Adresse, die Minimaps eigene Einträge und die Oberfläche nennen. Gebunden wird nie `0.0.0.0` oder `::` (Q16). */
export const MCP_ENDPOINT_HOST = '127.0.0.1'
/** Die zweite Adresse, an die der Endpunkt bindet, damit `localhost` immer ihn erreicht (mcp-server/18, E196). */
export const MCP_ENDPOINT_HOST_IPV6 = '::1'
/** Vorgabe des Ports (Q10); in den Einstellungen änderbar zwischen den Grenzen. */
export const MCP_ENDPOINT_DEFAULT_PORT = 47615
export const MCP_ENDPOINT_MIN_PORT = 1024
export const MCP_ENDPOINT_MAX_PORT = 65535

/**
 * So lange hält der Endpunkt eine MCP-Sitzung ohne jede Anfrage und ohne offenen Strom (GET), dann schließt er sie wie
 * „Verbindungen trennen“: Ein Client, der ohne `DELETE` ging (abgestürzt, beendet), steht nicht ewig in der Liste.
 */
export const MCP_SESSION_IDLE_MS = 30 * 60 * 1000

/** Die Variablen, die Minimap in die Umgebung seiner Terminals und Sessions setzt (Q9). */
export const MCP_TOKEN_VARIABLE = 'MINIMAP_MCP_TOKEN'
export const MCP_PORT_VARIABLE = 'MINIMAP_MCP_PORT'
/** Der Token des Rechners: `mm_` und 32 Zufallsbytes in base64url (Q9); auf dem Bildschirm gekürzt (Q24). */
export const MCP_TOKEN_PATTERN = /^mm_[A-Za-z0-9_-]{43}$/

/**
 * Die Server, die über den Endpunkt nach außen gehen können (Q2), mit ihrem Pfad (Q1); `minimap` ist die Agenten-API
 * (agenten-zugriff/14). Welche davon einen Eintrag im Projekt bekommen, sagt `PROJECT_SERVERS` (`./project-setup.ts`).
 */
export const MCP_SERVER_NAMES = ['extensions', 'inbox', 'minimap'] as const
export type McpServerName = (typeof MCP_SERVER_NAMES)[number]
const MCP_SERVER_PATHS: Readonly<Record<McpServerName, string>> = {
  extensions: '/mcp/extensions',
  inbox: '/mcp/inbox',
  minimap: '/mcp/minimap'
}

/** Die Zustände des Endpunkts als geschlossene Menge; `bind-failed` deckt jeden anderen Fehler beim Binden ab. */
export type McpEndpointStateName = 'off' | 'starting' | 'running' | 'port-in-use' | 'bind-failed' | 'stopped'

/**
 * Der Zustand: `off` ab Werk, `stopped` nach einem Stopp in diesem Lauf. Wo ein Port dazugehört, steht er dabei.
 */
export type McpEndpointState =
  | { state: 'off' }
  | { state: 'stopped' }
  | { state: 'starting' | 'running' | 'port-in-use' | 'bind-failed'; port: number }

/** Warum der Endpunkt eine Anfrage abweist (Spec „Gründe“), mit dem HTTP-Status. */
export const MCP_REQUEST_STATUS = {
  unauthorized: 401,
  'forbidden-host': 403,
  'forbidden-origin': 403,
  'server-disabled': 404,
  'unknown-server': 404
} as const
export type McpRequestReason = keyof typeof MCP_REQUEST_STATUS

/** Ein Port, den die Einstellung zulässt. */
export function isEndpointPort(port: number): boolean {
  return Number.isInteger(port) && port >= MCP_ENDPOINT_MIN_PORT && port <= MCP_ENDPOINT_MAX_PORT
}

/**
 * Gegen DNS-Rebinding (Q16): Nur `127.0.0.1:<port>`, `[::1]:<port>` und `localhost:<port>` gelten. Ein Name, den eine
 * fremde Seite auf Loopback zeigen lässt, kommt mit seinem eigenen `Host` und fällt hier heraus.
 */
export function hostAllowed(host: string | undefined, port: number): boolean {
  if (host === undefined) return false
  const names = [MCP_ENDPOINT_HOST, `[${MCP_ENDPOINT_HOST_IPV6}]`, 'localhost']
  return names.some((name) => host.toLowerCase() === `${name}:${port}`)
}

/** Der Pfad eines Servers am Endpunkt, etwa `/mcp/inbox`. */
export const mcpServerPath = (name: McpServerName): string => MCP_SERVER_PATHS[name]

/** Der Server zu einem Pfad, ohne Abfrage (`?…`); `undefined`, wenn kein Server so heißt. */
export function serverOfPath(path: string): McpServerName | undefined {
  const bare = path.split('?', 1)[0]
  return MCP_SERVER_NAMES.find((name) => MCP_SERVER_PATHS[name] === bare)
}
