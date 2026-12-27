/**
 * Der MCP-Endpunkt im Kern (mcp-server/03, Spec Q3, Q9, Q10, Q20, ADR 0024): ab Werk aus, Start und Stopp von Hand
 * oder mit der App, endet immer mit ihr. Hält den Zustand als geschlossene Menge, den Token des Rechners und die
 * Server hinter den Pfaden (`mount`, die Naht der Tickets 04 und 05). Was eine Anfrage darf, prüft `guard.ts`; wer
 * verbunden ist und was aufgerufen wurde, hält `monitor.ts` (Ticket 06).
 *
 * Starten und Stoppen laufen nacheinander: Ein Stopp während des Startens wartet den Start ab, zwei Starts binden
 * einmal. Ein belegter Port ist `port-in-use`, ohne zweiten Versuch und ohne anderen Port (Q10).
 */
import { randomBytes } from 'node:crypto'
import * as v from 'valibot'
import {
  MCP_PORT_VARIABLE,
  MCP_TOKEN_PATTERN,
  MCP_TOKEN_VARIABLE,
  type McpEndpointState,
  type McpServerName
} from '../../shared/mcp/endpoint'
import type { McpMonitorSnapshot } from '../../shared/mcp/monitor'
import type { Disposable } from '../ports/disposable'
import type { Logger } from '../ports/logger'
import type { McpHttpHost, McpListening, McpTokenFile, McpToolServer } from '../ports/mcp-endpoint'
import { admitRequest } from './guard'
import { createMcpMonitor } from './monitor'

const tokenSchema = v.pipe(v.string(), v.trim(), v.regex(MCP_TOKEN_PATTERN))

const newToken = (): string => `mm_${randomBytes(32).toString('base64url')}`

export interface McpEndpointParts {
  http: McpHttpHost
  tokenFile: McpTokenFile
  log: Pick<Logger, 'info' | 'error'>
  /** Der Port aus den Einstellungen (`mcpEndpointPort`), bei jedem Start gelesen. */
  port(): number
  /** „Mit der App starten“ (`mcpEndpointAutoStart`). */
  autoStart(): boolean
}

/** Der Hinweis beim Start (Q20): Der Port war belegt, als die App den Endpunkt starten wollte. */
interface McpStartupHint {
  port: number
}

export interface McpEndpoint {
  state(): McpEndpointState
  /** Jeder Wechsel des Zustands; gibt das Abmelden zurück. */
  onChange(listener: (state: McpEndpointState) => void): () => void
  /** Liest den Token des Rechners oder legt ihn beim ersten Start an. */
  prepare(): Promise<void>
  start(): Promise<McpEndpointState>
  stop(): Promise<McpEndpointState>
  /**
   * Der Token für die Zeile zum Kopieren der Einstellungen (Ticket 07), nur an Fenster; legt ihn beim ersten Lesen an.
   * Er geht nie ins Protokoll.
   */
  token(): Promise<string>
  /** Schreibt einen neuen Token; der alte gilt sofort nicht mehr, alle offenen Verbindungen enden. */
  renewToken(): Promise<{ ok: true } | { reason: 'write-failed' }>
  /** Nach jedem erneuerten Token (ohne ihn); gibt das Abmelden zurück. */
  onTokenChange(listener: () => void): () => void
  /** Beim Start der App: startet nur mit „Mit der App starten“. */
  startWithApp(): Promise<void>
  /** Einmal je Start der App der Hinweis „Port belegt“, sonst `null`; wartet auf `startWithApp`. */
  takeStartupHint(): Promise<McpStartupHint | null>
  /**
   * `MINIMAP_MCP_TOKEN` und `MINIMAP_MCP_PORT` für Terminals und Sessions, sobald der Token gelesen ist; der Port ist,
   * solange der Endpunkt läuft, der gebundene.
   */
  environment(): Record<string, string>
  /** Hängt einen Server an seinen Pfad (Tickets 04, 05); das Aushängen trennt seine Clients. */
  mount(name: McpServerName, server: McpToolServer): Disposable
  /** „Verbindungen trennen“ (Q5, Q25): die eines Servers oder alle; der Endpunkt bleibt gebunden. */
  disconnect(server?: McpServerName): Promise<void>
  /** Verbundene Clients und die letzten Aufrufe je Server (Ticket 06); das Protokoll überdauert jeden Stopp. */
  monitor(): McpMonitorSnapshot
  /** Änderungen an Clients und Aufrufen, gebündelt; gibt das Abmelden zurück. */
  onMonitorChange(listener: () => void): () => void
  /** Beim Beenden der App. */
  shutdown(): Promise<void>
}

export function createMcpEndpoint(parts: McpEndpointParts): McpEndpoint {
  const { http, tokenFile, log } = parts
  let current: McpEndpointState = { state: 'off' }
  let token: string | undefined
  let listening: McpListening | undefined
  let preparing: Promise<void> | undefined
  let queue: Promise<unknown> = Promise.resolve()
  let withApp: Promise<void> = Promise.resolve()
  let hint: McpStartupHint | undefined
  const servers = new Map<McpServerName, McpToolServer>()
  const monitor = createMcpMonitor()
  const listeners = new Set<(state: McpEndpointState) => void>()
  const renewed = new Set<() => void>()

  function change(next: McpEndpointState): McpEndpointState {
    current = next
    for (const listener of listeners) listener(next)
    return next
  }

  /** Nacheinander, in der Reihenfolge der Aufrufe; ein Fehler hält die Schlange nicht an. */
  function serial<T>(work: () => Promise<T>): Promise<T> {
    const next = queue.then(work, work)
    queue = next.catch(() => undefined)
    return next
  }

  async function loadToken(): Promise<void> {
    const read = v.safeParse(tokenSchema, await tokenFile.read())
    if (read.success) {
      token = read.output
      return
    }
    const fresh = newToken()
    const written = await tokenFile.write(fresh)
    // Auch ohne Datei gilt der neue Token für diesen Lauf; nur der nächste Start bekommt einen anderen.
    if ('reason' in written) log.error('MCP-Endpunkt: Token speichern', written.reason)
    token = fresh
  }

  const prepare = (): Promise<void> => (preparing ??= loadToken())

  async function bind(): Promise<McpEndpointState> {
    if (current.state === 'running' || current.state === 'starting') return current
    await prepare()
    const port = parts.port()
    change({ state: 'starting', port })
    const bound = await http.listen(port, {
      admit: (request) => admitRequest(request, { port, token, server: (name) => servers.get(name) }),
      sessionOpened: monitor.opened,
      sessionClosed: (client) => {
        monitor.closed(client)
        servers.get(client.server)?.closed?.(client)
      },
      failed: (error) => log.error('MCP-Endpunkt: Anfrage gescheitert', error)
    })
    if ('reason' in bound) {
      log.info('mcp-endpoint.bind', { port, reason: bound.reason })
      return change({ state: bound.reason, port })
    }
    listening = bound
    log.info('mcp-endpoint.running', { host: bound.host, port: bound.port })
    return change({ state: 'running', port })
  }

  async function unbind(): Promise<McpEndpointState> {
    if (current.state === 'off' || current.state === 'stopped') return current
    const open = listening
    listening = undefined
    if (open) await open.close()
    monitor.forget()
    log.info('mcp-endpoint.stopped', {})
    return change({ state: 'stopped' })
  }

  async function renewToken(): Promise<{ ok: true } | { reason: 'write-failed' }> {
    await prepare()
    const fresh = newToken()
    const written = await tokenFile.write(fresh)
    if ('reason' in written) return written
    token = fresh
    for (const listener of renewed) listener()
    await disconnect()
    return { ok: true }
  }

  async function disconnect(server?: McpServerName): Promise<void> {
    const open = listening
    if (!open) return
    // Nur wer jetzt verbunden ist: Ein Client, der sich während des Trennens neu anmeldet, bleibt stehen.
    const ending = monitor.sessions(server)
    await open.disconnect(server)
    monitor.forget(ending)
  }

  function snapshot(): McpMonitorSnapshot {
    const activity = (name: McpServerName) => {
      const server = servers.get(name)
      const tools = server ? server.tools().map((tool) => tool.name) : []
      return { mounted: server !== undefined, tools, ...monitor.activity(name) }
    }
    return {
      clients: monitor.clients(),
      servers: { extensions: activity('extensions'), inbox: activity('inbox'), minimap: activity('minimap') }
    }
  }

  async function autoStart(): Promise<void> {
    if (!parts.autoStart()) return
    const result = await serial(bind)
    if (result.state === 'port-in-use') hint = { port: result.port }
  }

  return {
    state: () => current,
    onChange(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    prepare,
    start: () => serial(bind),
    stop: () => serial(unbind),
    async token() {
      await prepare()
      return token ?? ''
    },
    renewToken: () => serial(renewToken),
    onTokenChange(listener) {
      renewed.add(listener)
      return () => void renewed.delete(listener)
    },
    startWithApp() {
      withApp = autoStart().catch((error: unknown) => log.error('MCP-Endpunkt mit der App starten', error))
      return withApp
    },
    async takeStartupHint() {
      await withApp
      const taken = hint ?? null
      hint = undefined
      return taken
    },
    // Läuft er, zählt der gebundene Port; sonst der eingestellte, auf dem er starten wird.
    environment: () =>
      token === undefined
        ? {}
        : { [MCP_TOKEN_VARIABLE]: token, [MCP_PORT_VARIABLE]: String(listening?.port ?? parts.port()) },
    mount(name, server) {
      const observed = monitor.observe(name, server)
      servers.set(name, observed)
      monitor.touch()
      const watched = server.onToolsChanged?.(() => monitor.touch())
      return {
        dispose() {
          watched?.dispose()
          if (servers.get(name) !== observed) return
          servers.delete(name)
          monitor.touch()
          void disconnect(name)
        }
      }
    },
    disconnect,
    monitor: snapshot,
    onMonitorChange: monitor.onChange,
    async shutdown() {
      await serial(unbind)
      monitor.dispose()
    }
  }
}
