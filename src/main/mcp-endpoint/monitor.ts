/**
 * Die Überwachung des MCP-Endpunkts (mcp-server/06, Spec Q4): verbundene Clients aus den Meldungen des Hosts und je
 * Server ein Ringpuffer der letzten Aufrufe. Nur im Speicher, nie auf der Platte; ein Eintrag hält weder Argumente noch
 * Ergebnisse. Änderungen meldet sie gebündelt, damit viele Aufrufe die Fenster nicht fluten.
 */
import { MCP_SERVER_NAMES, type McpServerName } from '../../shared/mcp/endpoint'
import {
  MCP_CALL_LOG_SIZE,
  MCP_CALL_REASONS,
  MCP_MONITOR_NAME_LIMIT,
  type McpCallEntry,
  type McpCallOutcome,
  type McpClientEntry,
  type McpServerActivity
} from '../../shared/mcp/monitor'
import type { McpClient, McpToolServer } from '../ports/mcp-endpoint'

/** So lange sammelt die Überwachung Änderungen, bevor sie einmal meldet. */
const BATCH_MS = 250

/** Ein Ringpuffer fester Größe: Der neue Eintrag überschreibt den ältesten. */
function ring(size: number) {
  const slots: McpCallEntry[] = []
  let next = 0
  return {
    push(entry: McpCallEntry) {
      slots[next] = entry
      next = (next + 1) % size
    },
    /** Neueste zuerst. */
    newestFirst: (): McpCallEntry[] => [...slots.slice(next), ...slots.slice(0, next)].reverse()
  }
}

const clip = (text: string): string => text.slice(0, MCP_MONITOR_NAME_LIMIT)

function outcomeOf(reply: { isError: boolean; structured: Readonly<Record<string, unknown>> }): McpCallOutcome {
  if (!reply.isError) return 'ok'
  const reason = MCP_CALL_REASONS.find((known) => known === reply.structured['reason'])
  return reason ?? 'tool-failed'
}

interface McpMonitor {
  opened(client: McpClient): void
  closed(client: McpClient): void
  /** Hüllt einen Server so, dass jeder Aufruf gezählt und mit Dauer und Ausgang festgehalten wird. */
  observe(server: McpServerName, handler: McpToolServer): McpToolServer
  /** Die Sitzungen der Clients eines Servers oder aller, wie sie jetzt verbunden sind. */
  sessions(server?: McpServerName): string[]
  /** Vergisst die Clients dieser Sitzungen, ohne Liste alle (Trennen, Stopp); das Protokoll bleibt. */
  forget(sessions?: readonly string[]): void
  /** Meldet, dass sich etwas außerhalb geändert hat (ein Server ein- oder ausgehängt). */
  touch(): void
  clients(): McpClientEntry[]
  activity(server: McpServerName): Pick<McpServerActivity, 'callCount' | 'calls'>
  onChange(listener: () => void): () => void
  /** Hält eine ausstehende Meldung an (Ende der App). */
  dispose(): void
}

export function createMcpMonitor(): McpMonitor {
  const connected = new Map<string, McpClientEntry>()
  const logs = new Map(MCP_SERVER_NAMES.map((name) => [name, { count: 0, ring: ring(MCP_CALL_LOG_SIZE) }]))
  const listeners = new Set<() => void>()
  let ids = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function flush(): void {
    timer = undefined
    for (const listener of listeners) listener()
  }

  function touch(): void {
    timer ??= setTimeout(flush, BATCH_MS)
  }

  function record(server: McpServerName, client: McpClient, entry: McpCallEntry): void {
    const log = logs.get(server)
    if (log) {
      log.count += 1
      log.ring.push(entry)
    }
    const known = connected.get(client.session)
    if (known) known.calls += 1
    touch()
  }

  return {
    opened(client) {
      ids += 1
      connected.set(client.session, {
        id: ids,
        server: client.server,
        name: client.name === undefined ? null : clip(client.name),
        version: client.version === undefined ? null : clip(client.version),
        since: Date.now(),
        calls: 0
      })
      touch()
    },
    closed(client) {
      if (connected.delete(client.session)) touch()
    },
    observe(server, handler) {
      return {
        name: handler.name,
        version: handler.version,
        tools: (asker) => handler.tools(asker),
        ...(handler.onToolsChanged && { onToolsChanged: (listener) => handler.onToolsChanged!(listener) }),
        closed: (client) => handler.closed?.(client),
        async call(call) {
          const at = Date.now()
          const entry = (outcome: McpCallOutcome): McpCallEntry => ({
            tool: clip(call.tool),
            at,
            durationMs: Date.now() - at,
            outcome
          })
          try {
            const reply = await handler.call(call)
            record(server, call.client, entry(outcomeOf(reply)))
            return reply
          } catch (error) {
            // Der Port verspricht, nie zu werfen; tut ein Server es doch, zählt der Aufruf, und der Wurf geht weiter.
            record(server, call.client, entry('call-failed'))
            throw error
          }
        }
      }
    },
    sessions: (server) =>
      [...connected].filter(([, client]) => server === undefined || client.server === server).map(([id]) => id),
    forget(sessions) {
      if (sessions === undefined) connected.clear()
      else for (const session of sessions) connected.delete(session)
      touch()
    },
    touch,
    clients: () => [...connected.values()].map((client) => ({ ...client })),
    activity(server) {
      const log = logs.get(server)
      return log ? { callCount: log.count, calls: log.ring.newestFirst() } : { callCount: 0, calls: [] }
    },
    onChange(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    dispose() {
      clearTimeout(timer)
      timer = undefined
    }
  }
}
