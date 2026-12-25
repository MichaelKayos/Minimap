/**
 * Ollama als Anbieter von Agenten-Turns (agent-inbox/61): der echte Adapter mit den echten Werkzeugen, nur das Modell
 * hinter `/api/chat` und das Programm der Inbox sind simuliert. `model` antwortet je Anfrage.
 */
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { realFolder } from '@src/main/adapters/node-files/real-folder'
import { ollamaTurns, type OllamaTurnsDeps } from '@src/main/adapters/ollama/agent-turns'
import type { ContextStore, OllamaContext } from '@src/main/adapters/ollama/context-store'
import { ripgrepFolderSearch } from '@src/main/adapters/ripgrep/folder-search'
import { turnTools } from '@src/main/local-agent'
import type { OllamaCapability, OllamaChatRequest, OllamaReason, OllamaToolCall } from '@src/main/ports/ollama-api'
import { managedInboxTools } from '@src/shared/agent-provider'
import type { McpServer } from '@src/shared/local-agent/mcp-servers'
import { fakeMcpClients } from './mcp-clients'

export interface OllamaAnswer {
  text?: string
  calls?: Omit<OllamaToolCall, 'id'>[]
  promptTokens?: number
}
export type OllamaStep = OllamaAnswer | 'hang' | OllamaReason

interface FakeTurnOptions {
  model: (request: OllamaChatRequest) => OllamaStep
  capabilities?: OllamaCapability[]
  /** Das Modell kennt kein Aus für das Denken. */
  thinksAlways?: true
  /** Warum sich das Modell nicht lesen lässt. */
  unreadable?: OllamaReason
  /** Die Ordner aus `core.hooksPath`. */
  hooks?: string[]
  /** Das Programm der Inbox-Werkzeuge; ohne Angabe eines, das es gibt. */
  program?: string | undefined
}

/** Verläufe im Speicher, als Kopien wie von der Platte. */
export function memoryStore() {
  const contexts = new Map<string, OllamaContext>()
  const store: ContextStore = {
    async read(thread) {
      const value = contexts.get(thread)
      return value ? { value: structuredClone(value) } : { reason: 'missing' }
    },
    async write(thread, context) {
      contexts.set(thread, structuredClone(context))
      return true
    },
    async remove(thread) {
      contexts.delete(thread)
    }
  }
  return { contexts, store }
}

export function fakeOllamaTurns(options: FakeTurnOptions, patch: Partial<OllamaTurnsDeps> = {}) {
  const requests: OllamaChatRequest[] = []
  const { contexts, store } = memoryStore()
  /** Womit der Turn das Programm der Inbox startet. */
  const servers: McpServer[] = []
  const inbox = fakeMcpClients((server) => {
    servers.push(server)
    return [...managedInboxTools, 'claim_message'].map((name) => ({
      name,
      description: name,
      inputSchema: { type: 'object' }
    }))
  })
  let alive = 0
  const api: OllamaTurnsDeps['api'] = {
    async show() {
      if (options.unreadable) return { reason: options.unreadable }
      const capabilities = options.capabilities ?? ['completion', 'tools', 'thinking', 'vision']
      return { value: { capabilities, ...(options.thinksAlways && { thinksAlways: true }) } }
    },
    async chat(request, signal, part) {
      requests.push(structuredClone(request))
      const step = options.model(request)
      if (step === 'hang') {
        alive++
        await new Promise<void>((resolve) => {
          if (signal.aborted) resolve()
          signal.addEventListener('abort', () => resolve(), { once: true })
        })
        alive--
        return { reason: 'canceled' }
      }
      if (typeof step === 'string') return { reason: step }
      if (step.text) part({ kind: 'text', text: step.text })
      step.calls?.forEach((call, index) => part({ kind: 'tool-call', id: `call-${requests.length}-${index}`, ...call }))
      return { value: { doneReason: 'stop', promptTokens: step.promptTokens ?? 100, outputTokens: 10 } }
    }
  }
  const program = 'program' in options ? options.program : 'C:/Minimap/minimap-inbox.exe'
  const turns = ollamaTurns({
    api,
    store,
    files: environmentFiles,
    tools: turnTools({
      files: environmentFiles,
      realFolder,
      hooksFolders: async () => options.hooks ?? [],
      search: ripgrepFolderSearch,
      clients: inbox.clients,
      inboxProgram: async () => program
    }),
    contextLength: () => 8192,
    ...patch
  })
  return { turns, requests, contexts, servers, inbox, alive: () => alive + inbox.openCount() }
}
