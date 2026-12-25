/**
 * Ein Ollama-Ersatz als echter HTTP-Server auf `127.0.0.1` (G24): spielt die bereinigten Aufzeichnungen aus
 * `fixtures/ollama/` Byte für Byte ab, damit der Adapter gegen echte Antworten prüft. Einstellbar: keine Modelle,
 * nur Modelle ohne Werkzeuge, ein fremder Dienst und ein Abbruch mitten im Stream. „Läuft nicht“ ist `closedPort()`.
 */
import { readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { resolve } from 'node:path'
import { growingPrompt } from './ollama-tokens'

const folder = resolve(import.meta.dirname, '../../fixtures/ollama')
export const ollamaFixture = (name: string) => readFileSync(resolve(folder, name), 'utf8')

export interface OllamaServerOptions {
  /** `all`: die drei aufgezeichneten Modelle; `no-tools`: nur `gemma3:1b`; `none`: keine. */
  models?: 'all' | 'no-tools' | 'none'
  /** Antwortet wie ein fremder Dienst auf dem Port: HTTP 200 ohne `version`. */
  foreign?: boolean
  /** Bricht `/api/chat` nach den ersten Zeilen ab, wie bei Speichermangel (Befund §4). */
  crash?: boolean
  /** Bricht `/api/show` mit einem Verbindungsabbruch ab. */
  crashShow?: boolean
  /**
   * Die Antwort auf die `count`-te Anfrage an `/api/chat` (ab 0), statt der Aufzeichnung. `hold`: Der Stream bleibt
   * nach den Zeilen offen, bis der Client schließt (zum Unterbrechen); `crash`: Der Server bricht danach ab.
   */
  script?: (request: Record<string, unknown>, count: number) => ChatScript | undefined
}

export interface ChatScript {
  lines: string[]
  hold?: boolean
  crash?: boolean
}

/** Eine Antwort als NDJSON-Zeilen, im Format der Aufzeichnungen (für `script`). */
export function chatLines(reply: {
  text?: string[]
  thinking?: string[]
  calls?: { id?: string; name: string; arguments: Record<string, unknown> }[]
  promptTokens?: number
  outputTokens?: number
  doneReason?: string
  done?: boolean
}): string[] {
  const line = (message: object, done = false) =>
    JSON.stringify({
      model: 'qwen3:1.7b',
      created_at: '2026-12-19T05:04:27Z',
      message: { role: 'assistant', ...message },
      done
    })
  const lines = [
    ...(reply.thinking ?? []).map((thinking) => line({ content: '', thinking })),
    ...(reply.text ?? []).map((content) => line({ content })),
    ...(reply.calls ?? []).map((call, index) =>
      line({
        content: '',
        tool_calls: [
          { ...(call.id && { id: call.id }), function: { index, name: call.name, arguments: call.arguments } }
        ]
      })
    )
  ]
  if (reply.done === false) return lines
  return [
    ...lines,
    JSON.stringify({
      model: 'qwen3:1.7b',
      message: { role: 'assistant', content: '' },
      done: true,
      done_reason: reply.doneReason ?? 'stop',
      // Ohne Angabe setzt der Ersatz die Zahl, die mit dem Gespräch wächst (`ollama-tokens.ts`).
      ...(reply.promptTokens !== undefined && { prompt_eval_count: reply.promptTokens }),
      eval_count: reply.outputTokens ?? 10
    })
  ]
}

interface Seen {
  method: string
  path: string
  body: unknown
}

const showFiles: Record<string, string> = {
  'qwen3:1.7b': 'show-qwen3_1.7b.json',
  'qwen3:4b': 'show-qwen3_4b.json',
  'llama3.2:1b': 'show-llama3.2_1b.json',
  'gemma3:1b': 'show-gemma3_1b.json'
}

function tagsFor(models: NonNullable<OllamaServerOptions['models']>): string {
  if (models === 'all') return ollamaFixture('tags.json')
  const all = JSON.parse(ollamaFixture('tags.json')) as { models: { name: string }[] }
  return JSON.stringify({ models: models === 'none' ? [] : all.models.filter((item) => item.name === 'gemma3:1b') })
}

function send(response: ServerResponse, status: number, body: string, type = 'application/json; charset=utf-8') {
  response.writeHead(status, { 'content-type': type })
  response.end(body)
}

function capabilitiesOf(model: string): string[] {
  const file = showFiles[model]
  return file ? (JSON.parse(ollamaFixture(file)) as { capabilities: string[] }).capabilities : []
}

// Wie Ollama: Werkzeuge oder Denken ohne die Fähigkeit lehnt der Server mit 400 ab, ein unbekanntes Modell mit 404.
function refusal(request: Record<string, unknown>): [number, string] | undefined {
  const model = String(request['model'])
  if (!showFiles[model]) return [404, 'error-model-missing.json']
  const capabilities = capabilitiesOf(model)
  if (request['tools'] && !capabilities.includes('tools')) return [400, 'error-no-tools.json']
  if (request['think'] === true && !capabilities.includes('thinking')) return [400, 'error-no-thinking.json']
}

function lastRole(request: Record<string, unknown>): unknown {
  const messages = request['messages']
  const last: unknown = Array.isArray(messages) ? messages.at(-1) : undefined
  return typeof last === 'object' && last !== null && 'role' in last ? last.role : undefined
}

// Wie aufgezeichnet: nach einem Werkzeugergebnis die Antwort mit Text, sonst mit Werkzeugen der Aufruf.
function streamFile(request: Record<string, unknown>): string {
  if (request['think'] === true) return ollamaFixture('think.ndjson')
  if (request['tools'] && lastRole(request) !== 'tool') return ollamaFixture('chat-tool.ndjson')
  return JSON.stringify(JSON.parse(ollamaFixture('roundtrip.json'))) + '\n'
}

/** Was `/api/chat` antwortet: Status und Körper, für den Fake-Server und den Port-Ersatz. */
export function chatReply(
  request: Record<string, unknown>,
  options: OllamaServerOptions,
  count: number
): { status: number; body: string; hold?: boolean; crash?: boolean } {
  const refused = refusal(request)
  if (refused) return { status: refused[0], body: ollamaFixture(refused[1]) }
  const scripted = options.script?.(request, count)
  if (scripted) {
    const body = growingPrompt(options, request, scripted.lines.map((line) => line + '\n').join(''), false)
    return { status: 200, ...scripted, body }
  }
  if (options.crash) return { status: 200, body: ollamaFixture('abort.ndjson'), crash: true }
  return { status: 200, body: growingPrompt(options, request, streamFile(request), true) }
}

/** Die offen gehaltenen Antworten je Server (`hold`), für `push`. */
const heldBy = new WeakMap<OllamaServerOptions, ServerResponse[]>()

function chat(response: ServerResponse, request: Record<string, unknown>, options: OllamaServerOptions, count = 0) {
  const reply = chatReply(request, options, count)
  if (reply.status !== 200) return send(response, reply.status, reply.body)
  response.writeHead(200, { 'content-type': 'application/x-ndjson' })
  if (reply.crash) return response.write(reply.body, () => response.socket?.destroy())
  if (reply.hold) {
    heldBy.get(options)?.push(response)
    return response.write(reply.body)
  }
  response.end(reply.body)
}

function show(response: ServerResponse, request: Record<string, unknown>, options: OllamaServerOptions) {
  if (options.crashShow) return response.socket?.destroy()
  const file = showFiles[String(request['model'])]
  if (!file) return send(response, 404, ollamaFixture('error-model-missing.json'))
  send(response, 200, ollamaFixture(file))
}

type Handler = (
  response: ServerResponse,
  request: Record<string, unknown>,
  options: OllamaServerOptions,
  count?: number
) => void
const routes: Record<string, Handler> = {
  'GET /api/version': (response, _, options) =>
    send(response, 200, options.foreign ? '{"status":"ok"}' : ollamaFixture('version.json')),
  'GET /api/tags': (response, _, options) => send(response, 200, tagsFor(options.models ?? 'all')),
  'POST /api/show': show,
  'POST /api/chat': chat
}

function route(seen: Seen, response: ServerResponse, options: OllamaServerOptions, count: number) {
  const key = `${seen.method} ${seen.path}`
  const handler = options.foreign && key !== 'GET /api/version' ? undefined : routes[key]
  if (!handler) return send(response, 404, '404 page not found', 'text/plain')
  handler(response, (seen.body ?? {}) as Record<string, unknown>, options, count)
}

function readBody(request: IncomingMessage): Promise<unknown> {
  return new Promise((done) => {
    let text = ''
    request.setEncoding('utf8')
    request.on('data', (part: string) => (text += part))
    request.once('end', () => {
      try {
        done(text ? JSON.parse(text) : undefined)
      } catch {
        done(undefined)
      }
    })
  })
}

export async function startOllamaServer(options: OllamaServerOptions = {}) {
  const requests: Seen[] = []
  const held: ServerResponse[] = []
  heldBy.set(options, held)
  const server = createServer((request, response) => {
    void readBody(request).then((body) => {
      const seen = { method: request.method ?? '', path: request.url ?? '', body }
      const count = requests.filter((item) => item.path === '/api/chat').length
      requests.push(seen)
      route(seen, response, options, count)
    })
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  return {
    port,
    requests,
    /** Schreibt weitere Zeilen (`chatLines`) in jede noch offen gehaltene Antwort (`hold`). */
    push: (lines: string[]) => {
      for (const response of held)
        if (!response.writableEnded) response.write(lines.map((line) => line + '\n').join(''))
    },
    close: () =>
      new Promise<void>((done) => {
        server.closeAllConnections()
        server.close(() => done())
      })
  }
}

/** Ein Port, auf dem gerade niemand hört: so sieht „installiert, läuft nicht“ von außen aus. */
export async function closedPort(): Promise<number> {
  const server = await startOllamaServer()
  await server.close()
  return server.port
}
