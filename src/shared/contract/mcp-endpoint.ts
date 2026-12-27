/**
 * Vertrag für den MCP-Endpunkt (mcp-server/03, Spec Q3, Q9, Q10, Q20): Zustand lesen und ihm folgen, Start, Stopp,
 * „Token erneuern“ und der eine Hinweis beim Start. Port und „Mit der App starten“ sind Einstellungen
 * (`mcpEndpointPort`, `mcpEndpointAutoStart`) und gehen über `settings.set`. Die Gruppe „MCP-Server“ der
 * Einstellungen (Ticket 07) baut darauf auf. Dazu die Überwachung (Ticket 06): Clients und letzte Aufrufe je Server,
 * Änderungen gebündelt, und „Verbindungen trennen“.
 */
import * as v from 'valibot'
import {
  MCP_ENDPOINT_MAX_PORT,
  MCP_ENDPOINT_MIN_PORT,
  MCP_SERVER_NAMES,
  MCP_TOKEN_PATTERN,
  type McpEndpointState
} from '../mcp/endpoint'
import { MCP_CALL_LOG_SIZE, MCP_CALL_REASONS, MCP_MONITOR_NAME_LIMIT, type McpMonitorSnapshot } from '../mcp/monitor'
import { event, none, request, schemaOf } from './define'

// Port 0 kommt nur im Test vor (freier Port des Systems); die Einstellung lässt ihn nicht zu.
const port = v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(MCP_ENDPOINT_MAX_PORT))

const state = schemaOf<McpEndpointState>()(
  v.variant('state', [
    v.object({ state: v.literal('off') }),
    v.object({ state: v.literal('stopped') }),
    v.object({ state: v.picklist(['starting', 'running', 'port-in-use', 'bind-failed']), port })
  ])
)

const time = v.pipe(v.number(), v.minValue(0))
const count = v.pipe(v.number(), v.integer(), v.minValue(0))
const name = v.pipe(v.string(), v.maxLength(MCP_MONITOR_NAME_LIMIT))
const serverName = v.picklist(MCP_SERVER_NAMES)

const activity = v.object({
  mounted: v.boolean(),
  tools: v.array(v.string()),
  callCount: count,
  calls: v.pipe(
    v.array(
      v.object({
        tool: name,
        at: time,
        durationMs: time,
        outcome: v.picklist(['ok', ...MCP_CALL_REASONS])
      })
    ),
    v.maxLength(MCP_CALL_LOG_SIZE)
  )
})

const monitor = schemaOf<McpMonitorSnapshot>()(
  v.object({
    clients: v.array(
      v.object({
        id: count,
        server: serverName,
        name: v.nullable(name),
        version: v.nullable(name),
        since: time,
        calls: count
      })
    ),
    servers: v.object({ extensions: activity, inbox: activity, minimap: activity })
  })
)

export const mcpEndpoint = {
  /** Der Zustand jetzt. */
  state: request('mcp-endpoint.state', { in: none, out: state, reads: true }),
  /** Jeder Wechsel, an alle Fenster. */
  stateChanged: event('mcp-endpoint.state-changed', state, { role: 'state' }),
  /** Startet auf dem Port aus den Einstellungen; das Ergebnis ist der Zustand danach (`port-in-use` ohne Ausweichen). */
  start: request('mcp-endpoint.start', { in: none, out: state }),
  stop: request('mcp-endpoint.stop', { in: none, out: state }),
  /**
   * Der Token des Rechners für die Zeile zum Kopieren der Einstellungen (Ticket 07, Q9, Q24): nur für Fenster, die
   * Oberfläche zeigt ihn gekürzt und kopiert ihn ganz. Sonst bleibt er im Hauptprozess.
   */
  token: request('mcp-endpoint.token', {
    in: none,
    out: v.object({ token: v.pipe(v.string(), v.regex(MCP_TOKEN_PATTERN)) }),
    reads: true
  }),
  /** Ein neuer Token des Rechners; alle offenen Verbindungen enden, der alte bekommt 401. */
  renewToken: request('mcp-endpoint.renew-token', {
    in: none,
    out: v.union([v.object({ ok: v.literal(true) }), v.object({ reason: v.literal('write-failed') })])
  }),
  /** Verbundene Clients und die letzten Aufrufe je Server; das Protokoll bleibt nach einem Stopp lesbar. */
  monitor: request('mcp-endpoint.monitor', { in: none, out: monitor, reads: true }),
  /** Das neue Bild nach Änderungen an Clients und Aufrufen, höchstens alle 250 ms, an alle Fenster. */
  monitorChanged: event('mcp-endpoint.monitor-changed', monitor, { role: 'state' }),
  /** „Verbindungen trennen“: die eines Servers, ohne `server` alle. Clients dürfen sich danach neu verbinden. */
  disconnect: request('mcp-endpoint.disconnect', {
    in: v.object({ server: v.optional(serverName) }),
    out: v.object({ ok: v.literal(true) })
  }),
  /**
   * Einmal je Start der App: „Mit der App starten“ traf auf einen belegten Port (Q20). Das erste Fenster, das
   * fragt, bekommt ihn, jedes weitere `null`. Wartet, bis der Start mit der App entschieden ist.
   */
  startupHint: request('mcp-endpoint.startup-hint', {
    in: none,
    out: v.nullable(v.object({ port: v.pipe(port, v.minValue(MCP_ENDPOINT_MIN_PORT)) }))
  })
}
