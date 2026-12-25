/**
 * Der HTTP-Host des MCP-Endpunkts (mcp-server/03, Port `McpHttpHost`): `node:http` auf `127.0.0.1` und je
 * MCP-Sitzung ein `StreamableHTTPServerTransport` aus dem MCP-SDK. Jede Anfrage geht zuerst durch `admit` aus dem
 * Kern (Host, Origin, Token, Pfad); eine abgewiesene bekommt Status und Grund, nie einen CORS-Header.
 *
 * Bindet genau einmal; ein belegter Port ist `port-in-use`, ohne zweiten Versuch (Q10). Eine Sitzung ohne Anfrage
 * und ohne offenen Strom endet nach `MCP_SESSION_IDLE_MS` wie getrennt (`sessionClosed`).
 */
import { randomUUID } from 'node:crypto'
import { createServer, type IncomingHttpHeaders, type IncomingMessage, type ServerResponse } from 'node:http'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type IsomorphicHeaders
} from '@modelcontextprotocol/sdk/types.js'
import {
  MCP_ENDPOINT_HOST,
  MCP_REQUEST_STATUS,
  MCP_SESSION_IDLE_MS,
  type McpRequestReason,
  type McpServerName
} from '../../../shared/mcp/endpoint'
import { AGENT_TOKEN_HEADER, CLIENT_TOKEN_HEADER } from '../../../shared/agent-api/caller-tokens'
import { MCP_REPLY_MAX_BYTES, mcpContent, replyBytes, type McpReplyReason } from '../../../shared/mcp/tool-content'
import type {
  McpBindReason,
  McpClient,
  McpHttpHandlers,
  McpHttpHost,
  McpListening,
  McpToolAsker,
  McpToolServer
} from '../../ports/mcp-endpoint'
import { toldTools } from './told-tools'

/** Die Kopfzeile, mit der ein Client seinen Ordner nennt (Q18). */
const FOLDER_HEADER = 'x-minimap-folder'
/** Die Kopfzeilen mit dem Token je Session und dem Client-Token (agenten-zugriff/15), klein wie bei Node. */
const AGENT_HEADER = AGENT_TOKEN_HEADER.toLowerCase()
const CLIENT_HEADER = CLIENT_TOKEN_HEADER.toLowerCase()

interface Session {
  readonly server: McpServerName
  readonly sdk: Server
  readonly transport: StreamableHTTPServerTransport
  /** Anfragen, die gerade laufen, und offene Ströme (GET); solange eine läuft, ruht die Frist. */
  active: number
  idle: ReturnType<typeof setTimeout> | undefined
  ended: boolean
}

/**
 * Eine Anfrage der Sitzung beginnt (mcp-server/03): Die Frist ohne Lebenszeichen ruht, bis die letzte Anfrage und
 * jeder offene Strom endet, auch wenn der Client einfach verschwindet. Danach schließt sie die Sitzung wie
 * „Verbindungen trennen“, nach `MCP_SESSION_IDLE_MS`.
 */
function busy(session: Session, response: ServerResponse): void {
  session.active += 1
  clearTimeout(session.idle)
  session.idle = undefined
  response.once('close', () => {
    session.active -= 1
    if (session.active > 0 || session.ended) return
    session.idle = setTimeout(() => void session.sdk.close(), MCP_SESSION_IDLE_MS)
  })
}

/** Eine Kopfzeile als Text; mehrfach gesendet zählt die erste. */
function header(headers: IncomingHttpHeaders | Record<string, string | string[] | undefined>, name: string) {
  const value = headers[name]
  return Array.isArray(value) ? value[0] : value
}

function refuse(response: ServerResponse, reason: McpRequestReason): void {
  response.writeHead(MCP_REQUEST_STATUS[reason], { 'content-type': 'application/json' })
  response.end(JSON.stringify({ reason }))
}

/** Wie das SDK selbst auf eine unbekannte Sitzung antwortet: Der Client meldet sich dann neu an. */
function unknownSession(response: ServerResponse): void {
  response.writeHead(404, { 'content-type': 'application/json' })
  response.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32001, message: 'Session not found' }, id: null }))
}

function bindOnce(
  http: ReturnType<typeof createServer>,
  port: number
): Promise<{ host: string; port: number } | { reason: McpBindReason }> {
  return new Promise((resolve) => {
    const failed = (error: NodeJS.ErrnoException): void =>
      resolve({ reason: error.code === 'EADDRINUSE' ? 'port-in-use' : 'bind-failed' })
    http.once('error', failed)
    http.listen({ host: MCP_ENDPOINT_HOST, port, exclusive: true }, () => {
      http.off('error', failed)
      const address = http.address()
      resolve(
        typeof address === 'object' && address
          ? { host: address.address, port: address.port }
          : { reason: 'bind-failed' }
      )
    })
  })
}

type ToolDescriptor = ReturnType<McpToolServer['tools']>[number]
type ToolReply = Awaited<ReturnType<McpToolServer['call']>>

/** Ein Werkzeug für `tools/list`; die Schemas sind nach MCP immer Objekte, `annotations` gehen unverändert mit. */
function listedTool({ outputSchema, ...tool }: ToolDescriptor) {
  const object = { type: 'object' as const }
  const listed = { ...tool, inputSchema: { ...tool.inputSchema, ...object } }
  return outputSchema === undefined ? listed : { ...listed, outputSchema: { ...outputSchema, ...object } }
}

/** Die Antwort nach MCP: Text, dann Bilder; über `MCP_REPLY_MAX_BYTES` statt ihrer der Grund `reply-too-large`. */
function mcpResult(reply: ToolReply) {
  if (replyBytes(reply) > MCP_REPLY_MAX_BYTES) {
    const reason: McpReplyReason = 'reply-too-large'
    return { isError: true, structuredContent: { reason }, content: mcpContent(reason) }
  }
  return {
    isError: reply.isError,
    structuredContent: { ...reply.structured },
    content: mcpContent(reply.text, reply.images)
  }
}

/** Ein SDK-Server für eine Sitzung, der Werkzeugliste und Aufrufe an den Server des Kerns gibt. */
function sessionServer(handler: McpToolServer, handlers: McpHttpHandlers, client: () => McpClient) {
  const sdk = new Server(
    { name: handler.name, version: handler.version },
    {
      capabilities: { tools: handler.onToolsChanged ? { listChanged: true } : {} }
    }
  )
  // Ohne offenen Strom (GET) des Clients verfällt die Meldung; er liest die Liste beim nächsten `tools/list`.
  const told = toldTools(handler, () => void sdk.sendToolListChanged().catch(() => undefined))
  const askerOf = (headers: IsomorphicHeaders = {}): McpToolAsker => ({
    client: client(),
    folder: header(headers, FOLDER_HEADER),
    agentToken: header(headers, AGENT_HEADER),
    clientToken: header(headers, CLIENT_HEADER)
  })
  sdk.setRequestHandler(ListToolsRequestSchema, (_request, extra) => ({
    tools: told.list(askerOf(extra.requestInfo?.headers)).map(listedTool)
  }))
  sdk.setRequestHandler(CallToolRequestSchema, async ({ params }, extra) => {
    const result = await handler.call({
      ...askerOf(extra.requestInfo?.headers),
      tool: params.name,
      arguments: params.arguments ?? {},
      signal: extra.signal
    })
    return mcpResult(result)
  })
  sdk.oninitialized = () => handlers.sessionOpened?.(client())
  return { sdk, told }
}

async function listen(port: number, handlers: McpHttpHandlers): Promise<McpListening | { reason: McpBindReason }> {
  const sessions = new Map<string, Session>()
  /** Sitzungen, deren `initialize` noch läuft: Trennen schließt auch sie, damit nach dem Aushängen keine nachkommt. */
  const starting = new Set<Session>()

  async function open(server: McpServerName, handler: McpToolServer, response: ServerResponse): Promise<Session> {
    let id: string | undefined
    const client = (): McpClient => {
      const info = sdk.getClientVersion()
      return { session: id ?? '', server, name: info?.name, version: info?.version }
    }
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => randomUUID(),
      onsessioninitialized: (sessionId) => {
        // Getrennt, während `initialize` lief: Die Sitzung entsteht nicht, ihre Kennung ist danach unbekannt.
        if (session.ended) return
        id = sessionId
        sessions.set(sessionId, session)
        busy(session, response)
      }
    })
    const { sdk, told } = sessionServer(handler, handlers, client)
    const session: Session = { server, sdk, transport, active: 0, idle: undefined, ended: false }
    sdk.onclose = () => {
      session.ended = true
      told.dispose()
      clearTimeout(session.idle)
      if (id === undefined || !sessions.delete(id)) return
      handlers.sessionClosed?.(client())
    }
    starting.add(session)
    await sdk.connect(transport)
    return session
  }

  async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const admission = handlers.admit({
      method: request.method ?? '',
      path: request.url ?? '/',
      host: header(request.headers, 'host'),
      origin: header(request.headers, 'origin'),
      authorization: header(request.headers, 'authorization')
    })
    if ('reason' in admission) return refuse(response, admission.reason)
    const sessionId = header(request.headers, 'mcp-session-id')
    if (sessionId !== undefined) {
      const session = sessions.get(sessionId)
      if (session?.server !== admission.server) return unknownSession(response)
      busy(session, response)
      return session.transport.handleRequest(request, response)
    }
    const session = await open(admission.server, admission.handler, response)
    try {
      await session.transport.handleRequest(request, response)
    } finally {
      starting.delete(session)
    }
    // Keine Sitzung entstanden (kein `initialize`): nichts festhalten.
    if (session.transport.sessionId === undefined) await session.transport.close()
  }

  const http = createServer((request, response) => {
    handle(request, response).catch((error: unknown) => {
      handlers.failed?.(error)
      if (!response.headersSent) response.writeHead(500)
      response.end()
    })
  })
  const bound = await bindOnce(http, port)
  if ('reason' in bound) return bound

  async function disconnect(server?: McpServerName): Promise<void> {
    const ending = new Set([...sessions.values(), ...starting])
    const matching = [...ending].filter((session) => server === undefined || session.server === server)
    await Promise.all(matching.map((session) => session.sdk.close()))
  }

  return {
    ...bound,
    disconnect,
    async close() {
      await disconnect()
      const closed = new Promise<void>((resolve) => http.close(() => resolve()))
      http.closeAllConnections()
      await closed
    }
  }
}

export function nodeMcpHttpHost(): McpHttpHost {
  return { listen }
}
