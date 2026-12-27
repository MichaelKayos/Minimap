/**
 * Ersatz für den Port `McpClients` (`src/main/ports/mcp-client.ts`, ollama-integration/11): Server im Speicher mit
 * festen Werkzeugen. `started` zählt die Starts je Server, `calls` die Aufrufe; `exit(name)` beendet einen Server,
 * `failing` lässt den Start eines Namens scheitern.
 */
import type { McpServer } from '../../src/shared/local-agent/mcp-servers'
import type { McpClients, McpConnection, McpToolInfo } from '../../src/main/ports/mcp-client'

export function fakeMcpClients(toolsOf: (server: McpServer) => McpToolInfo[]) {
  const started: string[] = []
  const calls: { server: string; name: string; input: unknown; cwd: string }[] = []
  const connections = new Map<string, { open: boolean }[]>()
  const failing = new Set<string>()
  const clients: McpClients = {
    async connect(server, cwd) {
      started.push(server.name)
      if (failing.has(server.name)) return { reason: 'server-unavailable' }
      const state = { open: true }
      connections.set(server.name, [...(connections.get(server.name) ?? []), state])
      const connection: McpConnection = {
        tools: async () => (state.open ? { value: toolsOf(server) } : { reason: 'server-exited' }),
        async call(name, input) {
          calls.push({ server: server.name, name, input, cwd })
          if (!state.open) return { reason: 'server-exited' }
          return name === 'fail' ? { text: 'kaputt', failed: true } : { text: `${server.name}:${name}` }
        },
        open: () => state.open,
        async close() {
          state.open = false
        }
      }
      return { value: connection }
    }
  }
  const exit = (name: string) => connections.get(name)?.forEach((state) => (state.open = false))
  const openCount = () => [...connections.values()].flat().filter((state) => state.open).length
  return { clients, started, calls, failing, exit, openCount }
}
