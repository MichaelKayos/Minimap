/**
 * Bindet den MCP-Endpunkt an beide Loopback-Adressen (mcp-server/18, E196): `127.0.0.1:<port>` und `[::1]:<port>`.
 * Hält er nur eine, kann ein fremder Prozess auf der anderen das Token eines Clients bekommen, der `localhost`
 * schreibt. Entweder gehören ihm beide, oder er startet nicht; nur wo es `::1` nicht gibt, genügt `127.0.0.1`.
 */
import type { Server } from 'node:http'
import { MCP_ENDPOINT_HOST, MCP_ENDPOINT_HOST_IPV6 } from '../../../shared/mcp/endpoint'
import type { McpBindReason } from '../../ports/mcp-endpoint'

/** Bindet einen Server exklusiv an eine Adresse: der gebundene Port, oder der Fehlercode von Node. */
export type BindAddress = (
  server: Server,
  address: string,
  port: number
) => Promise<{ port: number } | { code: string | undefined }>

export const bindAddress: BindAddress = (server, address, port) =>
  new Promise((resolve) => {
    const failed = ({ code }: NodeJS.ErrnoException): void => resolve({ code })
    server.once('error', failed)
    server.listen({ host: address, port, exclusive: true }, () => {
      server.off('error', failed)
      const bound = server.address()
      resolve(typeof bound === 'object' && bound ? { port: bound.port } : { code: undefined })
    })
  })

/** Der Rechner kennt `::1` nicht: Die Adresse fehlt, oder das System hat kein IPv6. */
const ADDRESS_MISSING: ReadonlySet<string | undefined> = new Set(['EADDRNOTAVAIL', 'EAFNOSUPPORT'])

const reasonOf = (code: string | undefined): McpBindReason => (code === 'EADDRINUSE' ? 'port-in-use' : 'bind-failed')

/** Gibt den Port frei und beendet alle Verbindungen. */
function closeServer(server: Server): Promise<void> {
  const closed = new Promise<void>((resolve) => server.close(() => resolve()))
  server.closeAllConnections()
  return closed
}

/**
 * Bindet je Adresse einen Server aus `create` an denselben Port, jede genau einmal. Scheitert `::1`, obwohl es die
 * Adresse gibt, ist `127.0.0.1` wieder frei, bevor der Grund zurückkommt.
 */
export async function listenOnLoopback(
  create: () => Server,
  port: number,
  bind: BindAddress
): Promise<{ port: number; close(): Promise<void> } | { reason: McpBindReason }> {
  const ipv4 = create()
  const first = await bind(ipv4, MCP_ENDPOINT_HOST, port)
  if ('code' in first) return { reason: reasonOf(first.code) }
  const ipv6 = create()
  const second = await bind(ipv6, MCP_ENDPOINT_HOST_IPV6, first.port)
  if ('port' in second) {
    return { port: first.port, close: async () => void (await Promise.all([ipv4, ipv6].map(closeServer))) }
  }
  if (ADDRESS_MISSING.has(second.code)) return { port: first.port, close: () => closeServer(ipv4) }
  await closeServer(ipv4)
  return { reason: reasonOf(second.code) }
}
