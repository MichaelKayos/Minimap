/**
 * Der HTTP-Host des MCP-Endpunkts mit echtem Socket auf 127.0.0.1 (mcp-server/03, Q1, Q10, Q16): Bindestelle,
 * belegter Port, Antworten auf abgewiesene Anfragen ohne CORS-Header, und ein eingehängter Server über Streamable
 * HTTP mit dem Client des MCP-SDK (die Naht der Tickets 04 und 05).
 */
import { request as httpRequest, type IncomingHttpHeaders } from 'node:http'
import { createServer, type Server as NetServer } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { nodeMcpHttpHost } from '@src/main/adapters/mcp-http/http-host'
import type {
  McpAdmission,
  McpClient,
  McpHttpRequest,
  McpListening,
  McpToolCall,
  McpToolServer
} from '@src/main/ports/mcp-endpoint'
import { MCP_SESSION_IDLE_MS } from '@src/shared/mcp/endpoint'
import { MCP_REPLY_MAX_BYTES } from '@src/shared/mcp/tool-content'

const opened: McpListening[] = []
const blockers: NetServer[] = []

afterEach(async () => {
  await Promise.all(opened.splice(0).map((listening) => listening.close()))
  await Promise.all(blockers.splice(0).map((server) => new Promise((resolve) => server.close(resolve))))
})

const calls: McpToolCall[] = []
const echo: McpToolServer = {
  name: 'minimap-echo',
  version: '1.0.0',
  tools: () => [{ name: 'echo', description: 'Gibt den Text zurück.', inputSchema: { properties: {} } }],
  call: async (call) => {
    calls.push(call)
    return { isError: false, structured: { said: call.arguments['text'] }, text: String(call.arguments['text']) }
  }
}

/** Ein Punkt als PNG, base64: Der SDK-Client prüft, dass Bilddaten base64 sind. */
const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
/** Ein Server mit Bild und Hinweisen (agenten-zugriff/06); `bild` mit `gross` sprengt die Obergrenze je Antwort. */
const pictures: McpToolServer = {
  name: 'minimap-bild',
  version: '1.0.0',
  tools: () => [
    {
      name: 'bild',
      description: 'Liefert ein Bild.',
      inputSchema: { properties: {} },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
    }
  ],
  call: async (call) => ({
    isError: false,
    structured: { width: 1 },
    text: 'ein Punkt',
    images: [{ mimeType: 'image/png', data: call.arguments['gross'] ? 'A'.repeat(MCP_REPLY_MAX_BYTES + 1) : PIXEL }]
  })
}

/** Bindet auf einem freien Port; `admit` sieht jede Anfrage. */
async function listen(admit: (request: McpHttpRequest) => McpAdmission = () => ({ server: 'inbox', handler: echo })) {
  const sessions: { opened: McpClient[]; closed: McpClient[] } = { opened: [], closed: [] }
  const bound = await nodeMcpHttpHost().listen(0, {
    admit,
    sessionOpened: (client) => sessions.opened.push(client),
    sessionClosed: (client) => sessions.closed.push(client)
  })
  if ('reason' in bound) throw new Error(`Binden scheiterte: ${bound.reason}`)
  opened.push(bound)
  return { listening: bound, sessions }
}

interface Reply {
  status: number
  headers: IncomingHttpHeaders
  body: string
}

function send(
  port: number,
  options: { method?: string; path?: string; headers?: Record<string, string>; body?: unknown }
) {
  return new Promise<Reply>((resolve, reject) => {
    const outgoing = httpRequest(
      {
        host: '127.0.0.1',
        port,
        method: options.method ?? 'POST',
        path: options.path ?? '/mcp/inbox',
        headers: options.headers
      },
      (response) => {
        let body = ''
        response.setEncoding('utf8')
        response.on('data', (chunk: string) => (body += chunk))
        response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body }))
      }
    )
    outgoing.on('error', reject)
    const body = options.body === undefined ? '{}' : JSON.stringify(options.body)
    outgoing.end(options.method === 'OPTIONS' || options.method === 'GET' ? undefined : body)
  })
}

/** Was ein Client des MCP-SDK bei jeder Anfrage mitschickt. */
const mcpHeaders = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }

const initialize = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'roh', version: '1' } }
}

const corsHeaders = (headers: IncomingHttpHeaders) =>
  Object.keys(headers).filter((name) => name.startsWith('access-control-'))

describe('Bindestelle', () => {
  it('bindet nur an 127.0.0.1', async () => {
    const { listening } = await listen()
    expect(listening.host).toBe('127.0.0.1')
    expect(listening.port).toBeGreaterThan(0)
  })

  it('meldet einen belegten Port als port-in-use und weicht nicht aus', async () => {
    const blocker = createServer()
    blockers.push(blocker)
    await new Promise<void>((resolve) => blocker.listen({ host: '127.0.0.1', port: 0 }, resolve))
    const address = blocker.address()
    const port = typeof address === 'object' && address ? address.port : 0
    const result = await nodeMcpHttpHost().listen(port, { admit: () => ({ reason: 'unauthorized' }) })
    expect(result).toEqual({ reason: 'port-in-use' })
  })

  it('gibt den Port beim Schließen frei', async () => {
    const { listening } = await listen()
    const port = listening.port
    await opened.pop()!.close()
    const again = await nodeMcpHttpHost().listen(port, { admit: () => ({ reason: 'unauthorized' }) })
    expect(again).toMatchObject({ host: '127.0.0.1', port })
    if (!('reason' in again)) opened.push(again)
  })
})

describe('Abgewiesene Anfragen', () => {
  it('gibt der Prüfung Methode, Pfad, Host, Origin und Authorization', async () => {
    const seen: McpHttpRequest[] = []
    const { listening } = await listen((request) => {
      seen.push(request)
      return { reason: 'unauthorized' }
    })
    await send(listening.port, {
      path: '/mcp/inbox?x=1',
      headers: { origin: 'https://evil.example', authorization: 'Bearer abc', host: 'rebind.example:1' }
    })
    expect(seen).toEqual([
      {
        method: 'POST',
        path: '/mcp/inbox?x=1',
        host: 'rebind.example:1',
        origin: 'https://evil.example',
        authorization: 'Bearer abc'
      }
    ])
  })

  it.each([
    ['unauthorized', 401],
    ['forbidden-host', 403],
    ['forbidden-origin', 403],
    ['server-disabled', 404],
    ['unknown-server', 404]
  ] as const)('%s ergibt %i, nur mit dem Grund im Körper und ohne CORS-Header', async (reason, status) => {
    const { listening } = await listen(() => ({ reason }))
    const reply = await send(listening.port, {})
    expect(reply.status).toBe(status)
    expect(JSON.parse(reply.body)).toEqual({ reason })
    expect(corsHeaders(reply.headers)).toEqual([])
  })

  it('meldet einen Fehler beim Bearbeiten an failed und antwortet 500', async () => {
    const failures: unknown[] = []
    const bound = await nodeMcpHttpHost().listen(0, {
      admit: () => {
        throw new Error('kaputt')
      },
      failed: (error) => failures.push(error)
    })
    if ('reason' in bound) throw new Error(bound.reason)
    opened.push(bound)
    const reply = await send(bound.port, {})
    expect(reply.status).toBe(500)
    expect(failures).toEqual([new Error('kaputt')])
  })

  it('ein Preflight bekommt keinen CORS-Header', async () => {
    const { listening } = await listen(() => ({ reason: 'forbidden-origin' }))
    const reply = await send(listening.port, {
      method: 'OPTIONS',
      headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' }
    })
    expect(reply.status).toBe(403)
    expect(corsHeaders(reply.headers)).toEqual([])
  })
})

describe('Eingehängter Server über Streamable HTTP', () => {
  async function connect(port: number, name = 'test-client') {
    const client = new Client({ name, version: '1.0.0' })
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp/inbox`), {
        requestInit: { headers: { authorization: 'Bearer t', 'x-minimap-folder': '/work/projekt' } }
      })
    )
    return client
  }

  it('listet Werkzeuge, ruft sie mit Client und Ordner und meldet den Client an', async () => {
    calls.length = 0
    const { listening, sessions } = await listen()
    const client = await connect(listening.port)
    const tools = await client.listTools()
    expect(tools.tools.map((tool) => tool.name)).toEqual(['echo'])
    const result = await client.callTool({ name: 'echo', arguments: { text: 'hallo' } })
    expect(result).toMatchObject({ isError: false, structuredContent: { said: 'hallo' } })
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatchObject({
      tool: 'echo',
      folder: '/work/projekt',
      client: { server: 'inbox', name: 'test-client', version: '1.0.0' }
    })
    expect(sessions.opened).toEqual([
      expect.objectContaining({ server: 'inbox', name: 'test-client', version: '1.0.0' })
    ])
    await client.close()
  })

  it('gibt Hinweise in tools/list aus; ein Server ohne bleibt ohne', async () => {
    const { listening } = await listen(() => ({ server: 'inbox', handler: pictures }))
    const client = await connect(listening.port)
    expect((await client.listTools()).tools[0]?.annotations).toEqual({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    })
    await client.close()
    const plain = await connect((await listen()).listening.port)
    expect((await plain.listTools()).tools[0]).not.toHaveProperty('annotations')
    await plain.close()
  })

  it('schickt Bilder als Inhalt image nach dem Textblock', async () => {
    const { listening } = await listen(() => ({ server: 'inbox', handler: pictures }))
    const client = await connect(listening.port)
    const result = await client.callTool({ name: 'bild', arguments: {} })
    expect(result).toMatchObject({ isError: false, structuredContent: { width: 1 } })
    expect(result.content).toEqual([
      { type: 'text', text: 'ein Punkt' },
      { type: 'image', mimeType: 'image/png', data: PIXEL }
    ])
    await client.close()
  })

  it('schickt eine übergroße Antwort nicht, sondern reply-too-large; die Sitzung bleibt', async () => {
    const { listening } = await listen(() => ({ server: 'inbox', handler: pictures }))
    const client = await connect(listening.port)
    const result = await client.callTool({ name: 'bild', arguments: { gross: true } })
    expect(result).toEqual({
      isError: true,
      structuredContent: { reason: 'reply-too-large' },
      content: [{ type: 'text', text: 'reply-too-large' }]
    })
    expect(await client.callTool({ name: 'bild', arguments: {} })).toMatchObject({ isError: false })
    await client.close()
  })

  it('trennt alle Sitzungen; eine getrennte Sitzung ist danach unbekannt', async () => {
    const { listening, sessions } = await listen()
    const client = await connect(listening.port)
    await listening.disconnect()
    expect(sessions.closed).toHaveLength(1)
    await expect(client.listTools()).rejects.toThrow()
    await client.close()
  })

  it('nach dem Trennen verbindet sich ein Client neu', async () => {
    const { listening, sessions } = await listen()
    const first = await connect(listening.port)
    await listening.disconnect()
    await first.close()
    const again = await connect(listening.port, 'wieder')
    expect((await again.listTools()).tools.map((tool) => tool.name)).toEqual(['echo'])
    expect(sessions.opened.map((client) => client.name)).toEqual(['test-client', 'wieder'])
    await again.close()
  })

  it('trennt nur die Sitzungen eines Servers', async () => {
    const { listening, sessions } = await listen()
    const client = await connect(listening.port)
    await listening.disconnect('extensions')
    expect(sessions.closed).toEqual([])
    await listening.disconnect('inbox')
    expect(sessions.closed).toHaveLength(1)
    await client.close()
  })

  it('trennt auch eine Sitzung, deren initialize beim Trennen noch läuft', async () => {
    let admitted = (): void => {}
    const arrived = new Promise<void>((resolve) => (admitted = resolve))
    const { listening, sessions } = await listen(() => {
      admitted()
      return { server: 'inbox', handler: echo }
    })
    const body = JSON.stringify(initialize)
    const reply = new Promise<Reply>((resolve, reject) => {
      const outgoing = httpRequest(
        {
          host: '127.0.0.1',
          port: listening.port,
          method: 'POST',
          path: '/mcp/inbox',
          headers: { ...mcpHeaders, 'content-length': Buffer.byteLength(body) }
        },
        (response) => {
          response.resume()
          response.on('end', () => resolve({ status: response.statusCode ?? 0, headers: response.headers, body: '' }))
        }
      )
      outgoing.on('error', reject)
      outgoing.write(body.slice(0, 10))
      void arrived.then(async () => {
        await listening.disconnect('inbox')
        outgoing.end(body.slice(10))
      })
    })
    const answered = await reply
    const id = answered.headers['mcp-session-id']
    if (typeof id === 'string') {
      const again = await send(listening.port, { headers: { ...mcpHeaders, 'mcp-session-id': id } })
      expect(again.status).toBe(404)
    }
    expect(sessions.opened).toEqual([])
  })

  it('weist eine Anfrage ohne Sitzung ab, die kein initialize ist, und hält nichts fest', async () => {
    const { listening, sessions } = await listen()
    const reply = await send(listening.port, {
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }
    })
    expect(reply.status).toBeGreaterThanOrEqual(400)
    expect(sessions.opened).toEqual([])
  })
})

describe('Sitzung ohne Lebenszeichen', () => {
  afterEach(() => vi.useRealTimers())
  const MINUTE = 60 * 1000

  /** Eine Sitzung über rohe Anfragen, ohne Strom (GET): nur Anfragen zählen. */
  async function rawSession(port: number) {
    const reply = await send(port, { headers: mcpHeaders, body: initialize })
    const id = reply.headers['mcp-session-id']
    if (typeof id !== 'string') throw new Error(`keine Sitzung: ${reply.status}`)
    return id
  }

  it('endet nach 30 Minuten ohne Anfrage wie getrennt; jede Anfrage beginnt die Frist neu', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { listening, sessions } = await listen()
    const id = await rawSession(listening.port)
    await vi.advanceTimersByTimeAsync(MCP_SESSION_IDLE_MS - MINUTE)
    const notice = { jsonrpc: '2.0', method: 'notifications/initialized' }
    expect(
      (await send(listening.port, { headers: { ...mcpHeaders, 'mcp-session-id': id }, body: notice })).status
    ).toBe(202)
    await vi.advanceTimersByTimeAsync(MCP_SESSION_IDLE_MS - MINUTE)
    expect(sessions.closed).toEqual([])
    await vi.advanceTimersByTimeAsync(2 * MINUTE)
    await vi.waitFor(() => expect(sessions.closed).toHaveLength(1))
    expect(sessions.closed[0]).toMatchObject({ session: id, server: 'inbox' })
    const after = await send(listening.port, { headers: { ...mcpHeaders, 'mcp-session-id': id }, body: notice })
    expect(after.status).toBe(404)
  })

  it('bleibt, solange ein Strom (GET) offen ist; ging der Client ohne DELETE, endet sie nach der Frist', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const { listening, sessions } = await listen()
    const client = new Client({ name: 'still', version: '1.0.0' })
    await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${listening.port}/mcp/inbox`)))
    await vi.waitFor(() => expect(sessions.opened).toHaveLength(1))
    await vi.advanceTimersByTimeAsync(2 * MCP_SESSION_IDLE_MS)
    expect(sessions.closed).toEqual([])
    await client.close()
    await vi.waitFor(async () => {
      await vi.advanceTimersByTimeAsync(MCP_SESSION_IDLE_MS)
      expect(sessions.closed).toHaveLength(1)
    })
  })
})
