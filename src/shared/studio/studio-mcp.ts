/**
 * Der Server „studio“ als MCP über stdio (design-studio/24): JSON-RPC 2.0, eine
 * Nachricht je Zeile, mit `report_result` und den Werkzeugen des Prüftabs
 * (design-studio/20). Nur `initialize`, `ping`, `tools/list` und `tools/call`;
 * Benachrichtigungen bleiben ohne Antwort. Jeder Aufruf geht an das Gateway
 * (`call`); der Server selbst entscheidet nichts und schreibt nichts.
 */
import { isRecord } from '../util/as-object'
import { checkToolList } from './check-tab'
import type { StudioRefusal } from './studio-refusal'
import { REPORT_RESULT, reportResultInputSchema } from './studio-tool'

/** Die Fassung des Protokolls, wenn der Client keine nennt. */
const PROTOCOL_VERSION = '2025-06-18'

/** Was das Gateway auf einen Aufruf antwortet. */
export type StudioCall = (
  tool: string,
  input: unknown
) => Promise<{ ok: true; result?: unknown } | { reason: StudioRefusal }>

const tools = [
  {
    name: REPORT_RESULT,
    description:
      'Reports your result for one note of a Minimap Studio request. Call it once per note instead of editing the request file.',
    inputSchema: reportResultInputSchema
  },
  ...checkToolList
]

type Id = string | number

const reply = (id: Id, result: unknown) => ({ jsonrpc: '2.0', id, result })
const error = (id: Id | null, code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } })

async function callTool(id: Id, params: unknown, call: StudioCall) {
  const { name, arguments: input } = isRecord(params) ? params : {}
  if (typeof name !== 'string') return error(id, -32602, 'Missing tool name')
  const answer = await call(name, input ?? {})
  if ('reason' in answer)
    return reply(id, { isError: true, content: [{ type: 'text', text: `refused: ${answer.reason}` }] })
  return reply(id, { content: [{ type: 'text', text: JSON.stringify(answer.result ?? { accepted: true }) }] })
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

function initialize(id: Id, params: unknown) {
  const asked =
    isRecord(params) && typeof params['protocolVersion'] === 'string' ? params['protocolVersion'] : undefined
  return reply(id, {
    protocolVersion: asked ?? PROTOCOL_VERSION,
    capabilities: { tools: {} },
    serverInfo: { name: 'minimap-studio', version: '1.0.0' }
  })
}

/** Die Antwort auf eine Zeile; `undefined` für eine Benachrichtigung oder eine Antwort des Clients. */
export async function answerMcp(text: string, call: StudioCall): Promise<object | undefined> {
  const request = requestOf(text)
  if ('answer' in request) return request.answer
  const { id, method, params } = request
  if (method === 'initialize') return initialize(id, params)
  if (method === 'ping') return reply(id, {})
  if (method === 'tools/list') return reply(id, { tools })
  if (method === 'tools/call') return callTool(id, params, call)
  return error(id, -32601, 'Method not found')
}
