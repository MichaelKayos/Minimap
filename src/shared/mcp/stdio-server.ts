/**
 * Ein MCP-Server über stdio, wie Minimap ihn an `claude` gibt (design-studio/24, erweiterungen/17): JSON-RPC 2.0,
 * eine Nachricht je Zeile. Nur `initialize`, `ping`, `tools/list` und `tools/call`; Benachrichtigungen und Antworten
 * des Clients bleiben ohne Antwort. Was ein Werkzeug tut, entscheidet `call`; eine Abweisung geht als Ergebnis mit
 * `isError` und dem Grund als Wort hinaus, nie als Fehler des Protokolls.
 */
import { isRecord } from '../util/as-object'
import { mcpContent, type McpFileImage, type McpToolAnnotations } from './tool-content'

/** Die Fassung des Protokolls, wenn der Client keine nennt. */
const PROTOCOL_VERSION = '2025-06-18'

/** Ein Werkzeug in `tools/list`; `annotations` und `outputSchema` wahlweise (agenten-zugriff/06), wie angegeben. */
export interface McpTool {
  readonly name: string
  readonly description: string
  readonly inputSchema: object
  readonly outputSchema?: object
  readonly annotations?: McpToolAnnotations
}

/**
 * Die Antwort auf einen Aufruf: ein Wert, wahlweise mit Bildern nach dem Text, oder ein Grund mit Daten dazu. `text`
 * ersetzt den Wert als JSON; bei einem Grund steht er dann zusätzlich in `structuredContent`, damit auch der Client
 * ihn liest und nicht nur das Modell.
 */
type McpCall = (
  tool: string,
  input: unknown
) => Promise<
  | { ok: true; result?: unknown; text?: string; images?: readonly McpFileImage[] }
  | { reason: string; detail?: unknown; text?: string }
>

/** Was den Server ausmacht: sein Name, seine Werkzeuge und wer die Aufrufe beantwortet. */
interface McpServer {
  readonly name: string
  readonly tools: readonly McpTool[]
  readonly call: McpCall
}

type Id = string | number

const reply = (id: Id, result: unknown) => ({ jsonrpc: '2.0', id, result })
const error = (id: Id | null, code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } })

const refusalText = (reason: string, detail: unknown): string =>
  detail === undefined ? `refused: ${reason}` : `refused: ${reason}\n${JSON.stringify(detail)}`

async function callTool(id: Id, params: unknown, call: McpCall) {
  const { name, arguments: input } = isRecord(params) ? params : {}
  if (typeof name !== 'string') return error(id, -32602, 'Missing tool name')
  const answer = await call(name, input ?? {})
  if ('reason' in answer) {
    const { reason, detail, text } = answer
    const content = [{ type: 'text', text: text ?? refusalText(reason, detail) }]
    return reply(id, { isError: true, content, ...(text !== undefined && { structuredContent: { reason } }) })
  }
  const text = answer.text ?? JSON.stringify(answer.result ?? { accepted: true })
  return reply(id, { content: mcpContent(text, answer.images) })
}

interface Request {
  id: Id
  method: string
  params: unknown
}

/** Die Zeile als Anfrage; sonst die Antwort darauf: ein Fehler oder `undefined` (Benachrichtigung, Antwort des Clients). */
function requestOf(text: string): Request | { answer: object | undefined } {
  let message: unknown
  try {
    message = JSON.parse(text)
  } catch {
    return { answer: error(null, -32700, 'Parse error') }
  }
  if (!isRecord(message)) return { answer: undefined }
  const { id, method, params } = message
  if (typeof method !== 'string')
    return { answer: 'method' in message ? error(null, -32600, 'Invalid request') : undefined }
  if (typeof id !== 'string' && typeof id !== 'number') return { answer: undefined }
  return { id, method, params }
}

function initialize(id: Id, params: unknown, name: string) {
  const asked =
    isRecord(params) && typeof params['protocolVersion'] === 'string' ? params['protocolVersion'] : undefined
  return reply(id, {
    protocolVersion: asked ?? PROTOCOL_VERSION,
    capabilities: { tools: {} },
    serverInfo: { name, version: '1.0.0' }
  })
}

/** Die Antwort auf eine Zeile; `undefined` für eine Benachrichtigung oder eine Antwort des Clients. */
export async function answerMcpLine(text: string, server: McpServer): Promise<object | undefined> {
  const request = requestOf(text)
  if ('answer' in request) return request.answer
  const { id, method, params } = request
  if (method === 'initialize') return initialize(id, params, server.name)
  if (method === 'ping') return reply(id, {})
  if (method === 'tools/list') return reply(id, { tools: server.tools })
  if (method === 'tools/call') return callTool(id, params, server.call)
  return error(id, -32601, 'Method not found')
}
