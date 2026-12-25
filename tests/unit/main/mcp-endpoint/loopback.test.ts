/**
 * Beide Loopback-Adressen des MCP-Endpunkts (mcp-server/18, E196), wo ein Rechner sich nicht einstellen lässt: `::1`
 * fehlt, ist belegt oder scheitert anders. `127.0.0.1` ist echt, nur der Bind auf `::1` ist nachgestellt. Echte
 * Listener auf beiden Adressen prüft `loopback.platform.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import { nodeMcpHttpHost } from '@src/main/adapters/mcp-http/http-host'
import { bindAddress, type BindAddress } from '@src/main/adapters/mcp-http/loopback'
import { createMcpEndpoint } from '@src/main/mcp-endpoint'
import type { McpToolServer } from '@src/main/ports/mcp-endpoint'
import { emptyToolServer, memoryTokenFile } from '@tests/fakes/mcp-endpoint'

/** Bindet `127.0.0.1` echt und antwortet für `::1` mit `code`; `before` läuft dazwischen mit dem Port. */
function ipv6Fails(code: string, before: (port: number) => Promise<void> = async () => {}) {
  const tried: string[] = []
  let port = 0
  const bind: BindAddress = async (server, address, wanted) => {
    tried.push(address)
    if (address !== '::1') return bindAddress(server, address, wanted)
    port = wanted
    await before(wanted)
    return { code }
  }
  return { bind, tried, port: () => port }
}

const refuseAll = { admit: () => ({ reason: 'unauthorized' }) as const }

/** Ob `127.0.0.1:<port>` antwortet, als HTTP-Status; `undefined`, wenn niemand lauscht. */
const statusOf = (port: number): Promise<number | undefined> =>
  fetch(`http://127.0.0.1:${port}/mcp/inbox`, { method: 'POST' }).then(
    (response) => response.status,
    () => undefined
  )

describe('Rechner ohne IPv6', () => {
  it.each(['EADDRNOTAVAIL', 'EAFNOSUPPORT'])(
    '%s auf ::1: bindet nur 127.0.0.1 und gibt es wieder frei',
    async (code) => {
      const { bind, tried } = ipv6Fails(code)
      const bound = await nodeMcpHttpHost(bind).listen(0, refuseAll)
      if ('reason' in bound) throw new Error(bound.reason)
      expect(tried).toEqual(['127.0.0.1', '::1'])
      expect(await statusOf(bound.port)).toBe(401)
      await bound.close()
      expect(await statusOf(bound.port)).toBeUndefined()
    }
  )

  it('der Endpunkt meldet running', async () => {
    const endpoint = createMcpEndpoint({
      http: nodeMcpHttpHost(ipv6Fails('EADDRNOTAVAIL').bind),
      tokenFile: memoryTokenFile(),
      log: { info: () => {}, error: () => {} },
      port: () => 0,
      autoStart: () => false
    })
    expect(await endpoint.start()).toMatchObject({ state: 'running' })
    await endpoint.shutdown()
  })

  it('fehlt 127.0.0.1, startet er nicht und versucht ::1 nicht', async () => {
    const tried: string[] = []
    const bound = await nodeMcpHttpHost(async (_server, address) => {
      tried.push(address)
      return { code: 'EADDRNOTAVAIL' }
    }).listen(0, refuseAll)
    expect(bound).toEqual({ reason: 'bind-failed' })
    expect(tried).toEqual(['127.0.0.1'])
  })
})

describe('::1 lässt sich nicht binden, obwohl es die Adresse gibt', () => {
  it.each([
    ['EADDRINUSE', 'port-in-use'],
    ['EACCES', 'bind-failed']
  ] as const)('%s ergibt %s, und 127.0.0.1 ist wieder frei', async (code, reason) => {
    const failing = ipv6Fails(code)
    expect(await nodeMcpHttpHost(failing.bind).listen(0, refuseAll)).toEqual({ reason })
    expect(failing.port()).toBeGreaterThan(0)
    expect(await statusOf(failing.port())).toBeUndefined()
  })

  it('beendet eine Sitzung, die zwischen den zwei Binds entstand', async () => {
    const server: McpToolServer = emptyToolServer()
    const seen: string[] = []
    const { bind } = ipv6Fails('EADDRINUSE', async (port) => {
      const response = await fetch(`http://127.0.0.1:${port}/mcp/inbox`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'früh', version: '1' } }
        })
      })
      const session = response.headers.get('mcp-session-id')
      if (session) seen.push(session)
      await response.text()
    })
    const closed: string[] = []
    const bound = await nodeMcpHttpHost(bind).listen(0, {
      admit: () => ({ server: 'inbox', handler: server }),
      sessionClosed: (client) => closed.push(client.session)
    })
    expect(bound).toEqual({ reason: 'port-in-use' })
    expect(seen).toHaveLength(1)
    expect(closed).toEqual(seen)
  })
})
