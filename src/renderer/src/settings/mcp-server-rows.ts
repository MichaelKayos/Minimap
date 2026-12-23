/**
 * Reine Logik der Gruppe „MCP-Server“ der Einstellungen (mcp-server/07, Spec Q2 bis Q5, Q9, Q10, Q24, Q26, Q27): die
 * Zeilen des Abschnitts *Server* aus dem Bild der Überwachung und den Schaltern, der Zustand einer Zeile als Folge von
 * Teilen (die Wörter setzt die Komponente aus dem Katalog), die Zeile zum Kopieren des Tokens, die Prüfung des Ports
 * und der Knopf je Zustand des Endpunkts. Ohne Vue.
 */
import { CHECK_TOOL_NAMES } from '../../../shared/studio/check-tab'
import { REPORT_RESULT } from '../../../shared/studio/studio-tool'
import {
  isEndpointPort,
  MCP_ENDPOINT_DEFAULT_PORT,
  MCP_PORT_VARIABLE,
  MCP_SERVER_NAMES,
  MCP_TOKEN_VARIABLE,
  mcpServerPath,
  type McpEndpointState,
  type McpServerName
} from '../../../shared/mcp/endpoint'
import type { McpCallEntry, McpCallOutcome, McpClientEntry, McpMonitorSnapshot } from '../../../shared/mcp/monitor'

/** Die Zeilen: die Server am Endpunkt (auch `minimap`, agenten-zugriff/14) und `studio`, der intern bleibt und nur lesend dasteht (Q2). */
export type McpServerRowId = McpServerName | 'studio'

export interface McpServerRowView {
  id: McpServerRowId
  /** Der Pfad am Endpunkt; `studio` hat keinen und auch keinen Schalter. */
  path: string | undefined
  enabled: boolean
  /** Der Server hängt am Endpunkt (die Inbox etwa nur, solange sie läuft); `studio` immer. */
  mounted: boolean
  tools: readonly string[]
  clients: readonly McpClientEntry[]
  /** Alle Aufrufe seit dem Start der App. */
  callCount: number
  /** Die letzten, neueste zuerst (höchstens 200). */
  calls: readonly McpCallEntry[]
}

/** Die Werkzeuge von `studio`: Das Ergebnis der Prototyp-Session und die des Prüftabs (design-studio/20). */
const STUDIO_TOOLS: readonly string[] = [REPORT_RESULT, ...CHECK_TOOL_NAMES]

export function serverRows(
  monitor: McpMonitorSnapshot,
  switches: Readonly<Record<McpServerName, boolean>>
): McpServerRowView[] {
  const shared = MCP_SERVER_NAMES.map((id): McpServerRowView => ({
    id,
    path: mcpServerPath(id),
    enabled: switches[id],
    mounted: monitor.servers[id].mounted,
    tools: monitor.servers[id].tools,
    clients: monitor.clients.filter((client) => client.server === id),
    callCount: monitor.servers[id].callCount,
    calls: monitor.servers[id].calls
  }))
  const studio: McpServerRowView = {
    id: 'studio',
    path: undefined,
    enabled: true,
    mounted: true,
    tools: STUDIO_TOOLS,
    clients: [],
    callCount: 0,
    calls: []
  }
  return [...shared, studio]
}

type StatusPart =
  | { kind: 'internal' | 'off' | 'on' | 'unavailable' }
  | { kind: 'clients'; count: number }
  | { kind: 'calls'; count: number }

/**
 * Der Zustand einer Zeile; die Zahlen nur, solange der Endpunkt läuft und der Server an ist. An, aber nicht
 * eingehängt (die Inbox ist aus oder noch nicht gestartet: kein Ordner offen, erweiterungen/41), heißt
 * *nicht verfügbar*: Anfragen bekämen `server-disabled`.
 */
export function statusParts(row: McpServerRowView, endpointRunning: boolean): StatusPart[] {
  if (row.path === undefined) return [{ kind: 'internal' }]
  if (!row.enabled) return [{ kind: 'off' }]
  if (!row.mounted) return [{ kind: 'unavailable' }]
  if (!endpointRunning) return [{ kind: 'on' }]
  return [{ kind: 'on' }, { kind: 'clients', count: row.clients.length }, { kind: 'calls', count: row.callCount }]
}

/**
 * Die Zeile zum Kopieren (Q9): `export …`, unter Windows die Form für PowerShell. Ein anderer Port als 47615 steht mit
 * darin (`MINIMAP_MCP_PORT`), sonst fände der Eintrag im Projekt den Endpunkt nicht (Q10).
 */
export function tokenLine(token: string, windows: boolean, port: number): string {
  const values: [string, string][] = [[MCP_TOKEN_VARIABLE, token]]
  if (port !== MCP_ENDPOINT_DEFAULT_PORT) values.push([MCP_PORT_VARIABLE, String(port)])
  return windows
    ? values.map(([name, value]) => `$env:${name} = "${value}"`).join('; ')
    : `export ${values.map(([name, value]) => `${name}=${value}`).join(' ')}`
}

/** So viele Zeichen des Tokens bleiben auf dem Bildschirm stehen (`mm_` und vier, Q24). */
const SHOWN = 7
const MASK = '•'.repeat(10)

/** Die Zeile auf dem Bildschirm: der Token gekürzt (Q24), damit er auf keinem Bildschirmfoto steht. */
export const shownTokenLine = (token: string | undefined, windows: boolean, port: number): string =>
  tokenLine(`${token?.slice(0, SHOWN) ?? ''}${MASK}`, windows, port)

/** Ein Entwurf im Feld des Ports taugt: nur Ziffern, zwischen 1024 und 65535 (Q10, Q26). */
export const portDraftValid = (draft: string): boolean => /^\d+$/.test(draft) && isEndpointPort(Number(draft))

/** Der Knopf neben dem Zustand. */
export function endpointAction(endpoint: McpEndpointState): 'start' | 'stop' | 'retry' {
  if (endpoint.state === 'running' || endpoint.state === 'starting') return 'stop'
  if (endpoint.state === 'port-in-use' || endpoint.state === 'bind-failed') return 'retry'
  return 'start'
}

/** Name und Version aus `clientInfo`; ohne beides das Wort des Katalogs (Q4). */
export const clientLabel = (client: McpClientEntry, unknown: string): string =>
  client.name === null ? unknown : [client.name, client.version].filter(Boolean).join(' ')

/** Rot steht nur ein Fehlschlag; ein Grund wie „Ordner nicht offen“ ist eine Ablehnung und steht fett (Q27). */
export const isFailedOutcome = (outcome: McpCallOutcome): boolean =>
  outcome === 'tool-failed' || outcome === 'call-failed' || outcome === 'failed'

/** Das Werkzeug des Blicks am Server `minimap` (`toolNameOf('view.capture')`, agenten-zugriff/09). */
export const GLANCE_TOOL = 'view_capture'

/**
 * Was die Spalte *Werkzeug* nennt: ein gelungener Blick als Wort aus dem Katalog („Blick aufgenommen“, 09.6), denn
 * Minimap behält das Bild nicht; sonst der Name des Werkzeugs.
 */
export const callLabel = (call: Pick<McpCallEntry, 'tool' | 'outcome'>, glanceTaken: string): string =>
  call.tool === GLANCE_TOOL && call.outcome === 'ok' ? glanceTaken : call.tool

/** Uhrzeit in der Sprache des Fensters: Aufrufe mit Sekunden, Clients seit wann ohne. */
export const clockTime = (at: number, language: string, seconds: boolean): string =>
  new Date(at).toLocaleTimeString(language, {
    hour: '2-digit',
    minute: '2-digit',
    ...(seconds && { second: '2-digit' })
  })
