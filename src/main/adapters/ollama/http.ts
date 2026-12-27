/**
 * Adapter „Ollama-API“ über `node:http`, nur zu `127.0.0.1` (G5). Ohne Proxy, ohne Zugangsdaten: Die lokale API hat
 * keine Anmeldung. Fehler kommen als geschlossener Grund, nie als Ausnahme oder Text des Servers.
 */
import { request, type IncomingMessage } from 'node:http'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { OllamaApi, OllamaReason, OllamaReply } from '../../ports/ollama-api'
import { chatStream, LOCAL_HOST, statusReason } from './chat-stream'
import { parseShow, parseTags, parseVersion } from './parse'

const VERSION_TIMEOUT_MS = 1500
const READ_TIMEOUT_MS = 5000
// Eine Antwort von /api/show mit Lizenz und Vorlage ist etwa 50 KB groß.
const BODY_LIMIT = 4 * 1024 * 1024

interface Exchange {
  status: number
  body: unknown
}

interface Call {
  port: number
  method: 'GET' | 'POST'
  path: string
  payload?: unknown
  timeoutMs: number
  signal?: AbortSignal | undefined
}

function failure(error: unknown, connected: boolean, signal?: AbortSignal): OllamaReason {
  if (signal?.aborted) return 'canceled'
  const code = error instanceof Error && 'code' in error ? error.code : undefined
  if (code === 'ETIMEDOUT') return 'timeout'
  return connected ? 'server-gone' : 'server-unreachable'
}

function collect(response: IncomingMessage, done: (reply: OllamaReply<Exchange>) => void) {
  const parts: Buffer[] = []
  let size = 0
  response.on('data', (part: Buffer) => {
    size += part.length
    if (size > BODY_LIMIT) return response.destroy(new Error('limit'))
    parts.push(part)
  })
  response.once('end', () => {
    const body = parsedJson(Buffer.concat(parts).toString('utf8'))
    done({ value: { status: response.statusCode ?? 0, body } })
  })
}

/** Ein Austausch mit fester Frist. Die Frist zählt bis zum Ende der Antwort. */
function exchange(call: Call): Promise<OllamaReply<Exchange>> {
  return new Promise((resolve) => {
    let connected = false
    let settled = false
    const finish = (reply: OllamaReply<Exchange>) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      call.signal?.removeEventListener('abort', abort)
      resolve(reply)
    }
    const body = call.payload === undefined ? undefined : JSON.stringify(call.payload)
    const outgoing = request(
      {
        host: LOCAL_HOST,
        port: call.port,
        method: call.method,
        path: call.path,
        agent: false,
        headers: body === undefined ? {} : { 'content-type': 'application/json' }
      },
      (response) => {
        response.on('error', (error) => finish({ reason: failure(error, true, call.signal) }))
        response.once('aborted', () => finish({ reason: failure(undefined, true, call.signal) }))
        collect(response, finish)
      }
    )
    const timer = setTimeout(() => {
      finish({ reason: 'timeout' })
      outgoing.destroy()
    }, call.timeoutMs)
    const abort = () => {
      finish({ reason: 'canceled' })
      outgoing.destroy()
    }
    // Vor jedem Abbruch: `destroy` meldet sich als Fehler der Anfrage.
    outgoing.on('error', (error) => finish({ reason: failure(error, connected, call.signal) }))
    if (call.signal?.aborted) return abort()
    call.signal?.addEventListener('abort', abort, { once: true })
    outgoing.once('socket', (socket) => socket.once('connect', () => (connected = true)))
    outgoing.end(body)
  })
}

async function read<T>(call: Call, parse: (body: unknown) => T | undefined): Promise<OllamaReply<T>> {
  const reply = await exchange(call)
  if ('reason' in reply) return reply
  const { status, body } = reply.value
  if (status < 200 || status >= 300) return { reason: statusReason(status) }
  const value = parse(body)
  return value === undefined ? { reason: 'invalid-reply' } : { value }
}

/** `port` wird je Aufruf gelesen: Eine geänderte Einstellung (ollama-integration/09) gilt ab dem nächsten Aufruf. */
export function ollamaHttp(port: () => number): OllamaApi {
  return {
    version: (signal) =>
      read({ port: port(), method: 'GET', path: '/api/version', timeoutMs: VERSION_TIMEOUT_MS, signal }, parseVersion),
    tags: (signal) =>
      read({ port: port(), method: 'GET', path: '/api/tags', timeoutMs: READ_TIMEOUT_MS, signal }, parseTags),
    show: (model, signal) =>
      read(
        {
          port: port(),
          method: 'POST',
          path: '/api/show',
          payload: { model },
          timeoutMs: READ_TIMEOUT_MS,
          signal
        },
        parseShow
      ),
    chat: (input, signal, part) => chatStream(port(), input, signal, part)
  }
}
