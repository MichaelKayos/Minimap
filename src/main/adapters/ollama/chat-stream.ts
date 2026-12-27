/**
 * `POST /api/chat` als NDJSON-Stream über `node:http`, nur zu `127.0.0.1` (G5). Der Abbruch schließt die
 * Verbindung, Ollama bricht dann selbst ab (Befund §4). Bricht der Server nach dem Aufbau weg (etwa beim
 * Speichermangel), kommt `server-gone`; ein Stream ohne Abschlusszeile ebenso. Entschieden wird nach dem Status.
 */
import { randomUUID } from 'node:crypto'
import { request, type IncomingMessage } from 'node:http'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type {
  OllamaChatDone,
  OllamaChatPart,
  OllamaChatRequest,
  OllamaReason,
  OllamaReply
} from '../../ports/ollama-api'
import { chatBody, readChatLine } from './chat-wire'

/** Nur der lokale Server (G5); auch für die übrigen Aufrufe in `http.ts`. */
export const LOCAL_HOST = '127.0.0.1'
// Ein Modell lädt auf der CPU einige Sekunden (Befund §3); so lange darf zwischen zwei Zeilen nichts kommen.
const IDLE_TIMEOUT_MS = 300_000
// Eine Zeile trägt höchstens einen Werkzeugaufruf mit Dateiinhalt.
const LINE_LIMIT = 4 * 1024 * 1024

type Reply = OllamaReply<OllamaChatDone>

function lines(response: IncomingMessage, part: (chunk: OllamaChatPart) => void, finish: (reply: Reply) => void) {
  let rest = ''
  let done: OllamaChatDone | undefined
  function take(text: string) {
    if (!text.trim() || done) return
    // Eine zufällige Kennung: Zähler je Stream wiederholten sich über die Runden eines Laufs.
    const read = readChatLine(parsedJson(text), () => `call-${randomUUID()}`)
    if (read.kind !== 'parts') return finish({ reason: read.kind === 'refused' ? 'rejected' : 'invalid-reply' })
    for (const chunk of read.parts) part(chunk)
    done = read.done
  }
  response.setEncoding('utf8')
  response.on('data', (chunk: string) => {
    rest += chunk
    const parts = rest.split('\n')
    rest = parts.pop() ?? ''
    if (rest.length > LINE_LIMIT) return finish({ reason: 'invalid-reply' })
    for (const text of parts) take(text)
  })
  response.once('end', () => {
    take(rest)
    finish(done ? { value: done } : { reason: 'server-gone' })
  })
}

/** Die Status mit eigener Bedeutung; 401 und 429 kommen von Modellen der Ollama-Cloud. */
const STATUS_REASONS: Partial<Record<number, OllamaReason>> = {
  401: 'signed-out',
  404: 'model-missing',
  429: 'rate-limited'
}

/** Ein HTTP-Fehler als Grund; jeder ohne eigene Bedeutung ist `rejected`, nie nach dem Text. */
export function statusReason(status: number): OllamaReason {
  return STATUS_REASONS[status] ?? 'rejected'
}

export function chatStream(
  port: number,
  input: OllamaChatRequest,
  signal: AbortSignal,
  part: (chunk: OllamaChatPart) => void
): Promise<Reply> {
  return new Promise((resolve) => {
    let connected = false
    let settled = false
    const finish = (reply: Reply) => {
      if (settled) return
      settled = true
      signal.removeEventListener('abort', abort)
      outgoing.destroy()
      resolve(reply)
    }
    const body = JSON.stringify(chatBody(input))
    const outgoing = request(
      {
        host: LOCAL_HOST,
        port,
        method: 'POST',
        path: '/api/chat',
        agent: false,
        headers: { 'content-type': 'application/json' }
      },
      (response) => {
        const gone = () => finish({ reason: signal.aborted ? 'canceled' : 'server-gone' })
        response.on('error', gone)
        response.once('aborted', gone)
        const status = response.statusCode ?? 0
        if (status !== 200) {
          response.resume()
          return finish({ reason: statusReason(status) })
        }
        lines(response, (chunk) => !settled && part(chunk), finish)
      }
    )
    const abort = () => finish({ reason: 'canceled' })
    outgoing.setTimeout(IDLE_TIMEOUT_MS, () => finish({ reason: 'timeout' }))
    outgoing.on('error', () => {
      if (signal.aborted) return finish({ reason: 'canceled' })
      finish({ reason: connected ? 'server-gone' : 'server-unreachable' })
    })
    if (signal.aborted) return abort()
    signal.addEventListener('abort', abort, { once: true })
    outgoing.once('socket', (socket) => socket.once('connect', () => (connected = true)))
    outgoing.end(body)
  })
}
