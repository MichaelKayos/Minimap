/**
 * Der MCP-Endpunkt (mcp-server/03): Zustand, Start, Stopp, Token lesen (07) und erneuern und der Hinweis beim Start (Q20). Jeden
 * Wechsel des Zustands meldet der Zusammenbau allen Fenstern (`app/mcp-endpoint-parts.ts`). Dazu die Überwachung und
 * „Verbindungen trennen“ (mcp-server/06).
 */
import { mcpEndpoint as contract } from '../../../shared/contract/mcp-endpoint'
import type { McpEndpoint } from '../../mcp-endpoint'
import type { Disposable } from '../../ports/disposable'
import type { AppRouter } from '../sender'

export function routeMcpEndpoint(
  router: AppRouter,
  endpoint: Pick<
    McpEndpoint,
    'state' | 'start' | 'stop' | 'token' | 'renewToken' | 'takeStartupHint' | 'monitor' | 'disconnect'
  >
): Disposable {
  return router.area(contract, {
    state: () => endpoint.state(),
    start: () => endpoint.start(),
    stop: () => endpoint.stop(),
    token: async () => ({ token: await endpoint.token() }),
    renewToken: () => endpoint.renewToken(),
    startupHint: () => endpoint.takeStartupHint(),
    monitor: () => endpoint.monitor(),
    disconnect: async ({ server }) => {
      await endpoint.disconnect(server)
      return { ok: true as const }
    }
  })
}
