/**
 * Ersatz für den Port `OllamaApi` ohne Netz, für Schichten über dem Adapter. Er liest dieselben Aufzeichnungen
 * wie `ollama-server.ts`, schon geprüft wie der Adapter, und besteht dieselbe Konformitätsprüfung
 * (`tests/agent-providers/ollama-conformance.ts`).
 */
import { randomUUID } from 'node:crypto'
import type {
  OllamaApi,
  OllamaChatDone,
  OllamaChatPart,
  OllamaChatRequest,
  OllamaReason,
  OllamaReply,
  OllamaShow,
  OllamaTag
} from '../../src/main/ports/ollama-api'
import { chatBody, readChatLine } from '../../src/main/adapters/ollama/chat-wire'
import { parseShow, parseTags } from '../../src/main/adapters/ollama/parse'
import { chatReply, ollamaFixture, type OllamaServerOptions } from './ollama-server'

export interface FakeOllamaOptions extends Pick<OllamaServerOptions, 'models' | 'script' | 'crash'> {
  /** `stopped`: Verbindung abgelehnt wie bei einem Server, der nicht läuft. */
  state?: 'running' | 'stopped'
  /** Bricht `show` mit diesem Grund ab. */
  showFails?: OllamaReason
}

const shows: Record<string, string> = {
  'qwen3:1.7b': 'show-qwen3_1.7b.json',
  'qwen3:4b': 'show-qwen3_4b.json',
  'llama3.2:1b': 'show-llama3.2_1b.json',
  'gemma3:1b': 'show-gemma3_1b.json'
}

/** Liest die NDJSON-Zeilen einer Antwort und reicht ihre Teile weiter; `done` aus der letzten Zeile. */
function readLines(
  body: string,
  part: (chunk: OllamaChatPart) => void
): { done: OllamaChatDone | undefined } | { reason: OllamaReason } {
  let done: OllamaChatDone | undefined
  for (const text of body.split('\n').filter((line) => line.trim())) {
    const read = readChatLine(JSON.parse(text), () => `call-${randomUUID()}`)
    if (read.kind !== 'parts') return { reason: read.kind === 'refused' ? 'rejected' : 'invalid-reply' }
    for (const chunk of read.parts) part(chunk)
    done = read.done
  }
  return { done }
}

/** Wie der Adapter: dieselbe Antwort des Fake-Servers, Zeile für Zeile gelesen, ohne Netz. */
async function replay(
  options: FakeOllamaOptions,
  request: OllamaChatRequest,
  count: number,
  signal: AbortSignal,
  part: (chunk: OllamaChatPart) => void
): Promise<OllamaReply<OllamaChatDone>> {
  if (signal.aborted) return { reason: 'canceled' }
  const reply = chatReply(JSON.parse(JSON.stringify(chatBody(request))), options, count)
  if (reply.status !== 200) return { reason: reply.status === 404 ? 'model-missing' : 'rejected' }
  const read = readLines(reply.body, part)
  if ('reason' in read) return read
  const done = read.done
  if (reply.crash) return { reason: 'server-gone' }
  if (reply.hold)
    return new Promise((resolve) => signal.addEventListener('abort', () => resolve({ reason: 'canceled' })))
  return done ? { value: done } : { reason: 'server-gone' }
}

export function fakeOllamaApi(options: FakeOllamaOptions = {}): OllamaApi & { state: 'running' | 'stopped' } {
  let chats = 0
  const tags = (): OllamaTag[] => {
    const all = parseTags(JSON.parse(ollamaFixture('tags.json'))) ?? []
    if (options.models === 'none') return []
    return options.models === 'no-tools' ? all.filter((item) => item.name === 'gemma3:1b') : all
  }
  const fake = {
    state: options.state ?? 'running',
    async version() {
      return fake.state === 'running' ? { value: '0.40.24' } : ({ reason: 'server-unreachable' } as const)
    },
    async tags() {
      return fake.state === 'running' ? { value: tags() } : ({ reason: 'server-unreachable' } as const)
    },
    async show(model: string) {
      if (fake.state !== 'running') return { reason: 'server-unreachable' } as const
      if (options.showFails) return { reason: options.showFails }
      const file = shows[model]
      const value: OllamaShow | undefined = file ? parseShow(JSON.parse(ollamaFixture(file))) : undefined
      return value ? { value } : ({ reason: 'model-missing' } as const)
    },
    async chat(request: OllamaChatRequest, signal: AbortSignal, part: (chunk: OllamaChatPart) => void) {
      if (fake.state !== 'running') return { reason: 'server-unreachable' } as const
      return replay(options, request, chats++, signal, part)
    }
  }
  return fake
}
