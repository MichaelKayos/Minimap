/**
 * Der MCP-Prozess `minimap-interactions` (agent-driven-interactions/02): hat
 * selbst keine Rechte und speichert nichts. Beim Start verbindet er sich mit
 * der Pipe des Gateways, löst das Token einmal ein (mit `pid`, `ppid`, `cwd`)
 * und löscht es aus seiner Umgebung; danach reicht er jeden Werkzeugaufruf über
 * diese Verbindung weiter. Nur diese Datei kennt den Server des MCP-SDK; den Transport über
 * stdio baut der Server-Modus der App (`../mcp-server-process.ts`).
 *
 * Ergebnisse stehen in `structuredContent` und inhaltsgleich als JSON-Text;
 * fachliche Abweisungen sind Werkzeugfehler mit Grund aus dem Vertrag, ein
 * unbekanntes Werkzeug ist ein JSON-RPC-Fehler. Bricht der Agent einen Aufruf
 * ab (`notifications/cancelled`), schickt der Prozess `cancel` an das Gateway.
 */
import { connect } from 'node:net'
import type { Readable } from 'node:stream'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js'
import { CallToolRequestSchema, ErrorCode, ListToolsRequestSchema, McpError } from '@modelcontextprotocol/sdk/types.js'
import * as v from 'valibot'
import {
  INTERACTIONS_PIPE_VARIABLE,
  INTERACTIONS_SERVER,
  INTERACTIONS_TOKEN_VARIABLE,
  interactionPipeReplySchema,
  isInteractionTool,
  type InteractionPipeReply
} from '../../../shared/interactions/mcp'
import { refuse, type Refusal } from '../../../shared/interactions/reasons'
import { interactionToolDescriptors } from './tools'

interface ServerIo {
  /** Die Umgebung des Prozesses; das Token wird daraus gelöscht. */
  env: Record<string, string | undefined>
  transport: Transport
  /** stdin des Prozesses: Schließt `claude` sie, endet der Server; der SDK-Transport bemerkt das nicht selbst. */
  input?: Readable
  pid: number
  ppid: number
  cwd: string
}

/** Für den Agenten: was ein `unavailable` bei jedem Aufruf heißt (Neustart dieses Prozesses mitten im Lauf). */
export const SERVER_INSTRUCTIONS =
  'Minimap interactive pages. If every tool returns unavailable after this server restarted, ' +
  "this run's access is used up: do not retry, ask the user in the conversation; the next run gets access again."

type Reply = { value: Record<string, unknown> } | Refusal
const gone: Reply = refuse('unavailable')

/** Die Verbindung zum Gateway: Anfrage mit fortlaufender ID, Antwort zur ID; nach dem Ende `unavailable`. */
interface Gateway {
  send(message: object, signal?: AbortSignal): Promise<Reply>
  close(): void
}

function parsedReply(line: string): InteractionPipeReply | undefined {
  try {
    const read = v.safeParse(interactionPipeReplySchema, JSON.parse(line))
    return read.success ? read.output : undefined
  } catch {
    return undefined
  }
}

function gatewayAt(address: string): Promise<Gateway | undefined> {
  return new Promise((ready) => {
    const waiting = new Map<number, (reply: Reply) => void>()
    let next = 1
    let open = false
    let buffer = ''
    const socket = connect(address)
    function send(message: object, signal?: AbortSignal): Promise<Reply> {
      if (!open) return Promise.resolve(gone)
      const id = next++
      socket.write(`${JSON.stringify({ ...message, id })}\n`)
      signal?.addEventListener('abort', () => void send({ op: 'cancel', call: id }), { once: true })
      return new Promise((done) => waiting.set(id, done))
    }
    socket.once('connect', () => {
      open = true
      ready({ send, close: () => socket.end() })
    })
    socket.setEncoding('utf8')
    socket.on('error', () => ready(undefined))
    // Ohne Gateway bekommt jeder offene Aufruf `unavailable`, keiner wartet weiter.
    socket.on('close', () => {
      open = false
      const left = [...waiting.values()]
      waiting.clear()
      left.forEach((done) => done(gone))
    })
    socket.on('data', (chunk: string) => {
      buffer += chunk
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const reply of lines.map(parsedReply)) {
        if (!reply || reply.id === null) continue
        waiting.get(reply.id)?.('reason' in reply ? refuse(reply.reason, reply.path) : { value: reply.value })
        waiting.delete(reply.id)
      }
    })
  })
}

/** Ergebnis oder Werkzeugfehler: `structuredContent` und derselbe JSON-Text. */
function toolResult(reply: Reply) {
  const data = 'reason' in reply ? reply : reply.value
  return {
    isError: 'reason' in reply,
    structuredContent: data,
    content: [{ type: 'text' as const, text: JSON.stringify(data) }]
  }
}

async function redeemAt(io: ServerIo): Promise<{ gateway?: Gateway; bound: Reply }> {
  const address = io.env[INTERACTIONS_PIPE_VARIABLE]
  const token = io.env[INTERACTIONS_TOKEN_VARIABLE]
  delete io.env[INTERACTIONS_TOKEN_VARIABLE]
  if (!token) return { bound: refuse('unauthorized') }
  const gateway = address ? await gatewayAt(address) : undefined
  if (!gateway) return { bound: gone }
  return { gateway, bound: await gateway.send({ op: 'redeem', token, pid: io.pid, ppid: io.ppid, cwd: io.cwd }) }
}

/** Bedient MCP über `io.transport`, bis der Agent die Verbindung schließt. */
export async function runInteractionsServer(io: ServerIo): Promise<void> {
  const redeemed = redeemAt(io)
  const server = new Server(
    { name: INTERACTIONS_SERVER, version: '1.0.0' },
    { capabilities: { tools: {} }, instructions: SERVER_INSTRUCTIONS }
  )
  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: interactionToolDescriptors.map((tool) => ({
      ...tool,
      inputSchema: { ...tool.inputSchema, type: 'object' as const }
    }))
  }))
  server.setRequestHandler(CallToolRequestSchema, async ({ params }, extra) => {
    // Ein Protokollfehler, kein fachlicher: Dieses Werkzeug gibt es hier nicht.
    if (!isInteractionTool(params.name)) throw new McpError(ErrorCode.InvalidParams, 'Unknown tool')
    const { gateway, bound } = await redeemed
    if (!gateway || 'reason' in bound) return toolResult(bound)
    const input = params.arguments ?? {}
    return toolResult(await gateway.send({ op: 'call', tool: params.name, input }, extra.signal))
  })
  const closed = new Promise<void>((done) => {
    server.onclose = done
  })
  await server.connect(io.transport)
  const end = () => void server.close()
  io.input?.once('end', end)
  if (io.input?.readableEnded) end()
  await closed
  io.input?.off('end', end)
  // Endet der Prozess, endet die Verbindung und mit ihr jedes offene Warten.
  ;(await redeemed).gateway?.close()
}
