/**
 * Der MCP-Endpunkt mit echten Listenern auf beiden Loopback-Adressen (mcp-server/18, E196): Windows, macOS und Linux
 * entscheiden selbst, ob zwei Prozesse denselben Port auf `127.0.0.1` und `::1` halten. Kennt der Rechner `::1` nicht,
 * entfallen die Fälle mit dieser Adresse; das Verhalten dort prüft `loopback.test.ts`.
 */
import { request as httpRequest } from 'node:http'
import { createServer, type Server } from 'node:net'
import { networkInterfaces } from 'node:os'
import { afterEach, describe, expect, it } from 'vitest'
import { nodeMcpHttpHost } from '@src/main/adapters/mcp-http/http-host'
import { admitRequest } from '@src/main/mcp-endpoint/guard'
import type { McpListening } from '@src/main/ports/mcp-endpoint'
import { emptyToolServer } from '@tests/fakes/mcp-endpoint'

const TOKEN = 'mm_' + 'a'.repeat(43)
const hasIpv6 = Object.values(networkInterfaces()).some((addresses) =>
  addresses?.some(({ address }) => address === '::1')
)
const WITHOUT_IPV6 = 'der Rechner kennt ::1 nicht'
const addresses = ['127.0.0.1', '::1'] as const

const opened: McpListening[] = []
const strangers: Server[] = []

afterEach(async () => {
  await Promise.all(opened.splice(0).map((listening) => listening.close()))
  await Promise.all(strangers.splice(0).map((server) => new Promise((resolve) => server.close(resolve))))
})

/** Der Endpunkt mit der echten Prüfung des Kerns; `port` 0 nimmt einen freien Port. */
async function start(port = 0) {
  let bound = port
  const listening = await nodeMcpHttpHost().listen(port, {
    admit: (request) =>
      admitRequest(request, {
        port: bound,
        token: TOKEN,
        server: (name) => (name === 'inbox' ? emptyToolServer() : undefined)
      })
  })
  if ('reason' in listening) return listening
  bound = listening.port
  opened.push(listening)
  return listening
}

async function running(): Promise<McpListening> {
  const listening = await start()
  if ('reason' in listening) throw new Error(`Binden scheiterte: ${listening.reason}`)
  return listening
}

/** Ein fremder Listener: der gebundene Port oder der Fehlercode. */
function occupy(host: string, port: number): Promise<number | string | undefined> {
  const server = createServer()
  return new Promise((resolve) => {
    server.once('error', (error: NodeJS.ErrnoException) => resolve(error.code))
    server.listen({ host, port, exclusive: true }, () => {
      strangers.push(server)
      const address = server.address()
      resolve(typeof address === 'object' && address ? address.port : undefined)
    })
  })
}

/** Ein `initialize` über `hostname`, `Host` wie Node ihn daraus bildet; der Status und der Grund einer Abweisung. */
function call(hostname: string, port: number, { path = '/mcp/inbox', headers = {} } = {}) {
  return new Promise<{ status: number | undefined; reason: unknown }>((resolve, reject) => {
    const outgoing = httpRequest(
      {
        hostname,
        port,
        path,
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
          authorization: `Bearer ${TOKEN}`,
          ...headers
        }
      },
      (response) => {
        let body = ''
        response.setEncoding('utf8')
        response.on('data', (chunk: string) => (body += chunk))
        response.on('end', () =>
          resolve({
            status: response.statusCode,
            reason: response.statusCode === 200 ? undefined : JSON.parse(body).reason
          })
        )
      }
    )
    outgoing.on('error', reject)
    outgoing.end(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'roh', version: '1' } }
      })
    )
  })
}

describe('Beide Loopback-Adressen', () => {
  it.for(['127.0.0.1', '::1', 'localhost'])('derselbe Aufruf über %s, mit denselben Regeln', async (name, { skip }) => {
    skip(name === '::1' && !hasIpv6, WITHOUT_IPV6)
    const { port } = await running()
    expect(await call(name, port)).toEqual({ status: 200, reason: undefined })
    expect(await call(name, port, { headers: { host: `rebind.example:${port}` } })).toEqual({
      status: 403,
      reason: 'forbidden-host'
    })
    expect(await call(name, port, { headers: { origin: `http://localhost:${port}` } })).toEqual({
      status: 403,
      reason: 'forbidden-origin'
    })
    expect(await call(name, port, { headers: { authorization: 'Bearer falsch' } })).toEqual({
      status: 401,
      reason: 'unauthorized'
    })
    expect(await call(name, port, { path: '/mcp/studio' })).toEqual({ status: 404, reason: 'unknown-server' })
  })

  it.for(addresses)(
    'hält ein fremder Prozess %s, meldet er port-in-use und hält keine Adresse',
    async (held, { skip }) => {
      skip(held === '::1' && !hasIpv6, WITHOUT_IPV6)
      const port = await occupy(held, 0)
      if (typeof port !== 'number') throw new Error(`fremder Listener: ${port}`)
      expect(await start(port)).toEqual({ reason: 'port-in-use' })
      const free = held === '::1' ? '127.0.0.1' : '::1'
      if (free === '127.0.0.1' || hasIpv6) expect(await occupy(free, port)).toBe(port)
    }
  )

  it.for(addresses)(
    'solange er läuft, scheitert ein zweiter Bind auf %s; nach dem Stoppen ist sie frei',
    async (host, { skip }) => {
      skip(host === '::1' && !hasIpv6, WITHOUT_IPV6)
      const { port } = await running()
      expect(await occupy(host, port)).toBe('EADDRINUSE')
      await opened.pop()!.close()
      expect(await occupy(host, port)).toBe(port)
    }
  )
})
