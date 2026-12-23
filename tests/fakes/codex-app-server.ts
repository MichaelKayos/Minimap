/**
 * Ein simulierter Codex-App-Server (agent-driven-interactions/41): spricht über die Pipe des Codex-Adapters das
 * JSON-RPC, das `createCodex` braucht (`initialize`, `model/list`, `thread/start`, `thread/resume`,
 * `mcpServerStatus/list`, `turn/start`), und tut mit dem `config` des Threads, was Codex 0.175.0 im Spike
 * design-studio/06 tat: Er startet den Server `minimap-interactions` aus Befehl, Argumenten und Umgebung als
 * Kindprozess und spricht MCP über stdio. Der Agent (`agent.call`) ruft die Werkzeuge wie ein Modell im Zug.
 *
 * Kein Netz, kein Konto, keine `codex`-CLI und kein `~/.codex`. Ansprüche auf Threads teilen sich die Instanzen
 * über `claims` wie die Dateien unter `minimap-writers` über Prozesse hinweg.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { tmpdir } from 'node:os'
import * as v from 'valibot'
import type { Backend } from '@src/main/adapters/codex/runtime'
import type { Pipe } from '@src/main/adapters/codex/process'
import { qualified } from '@src/main/adapters/codex/protocol'
import { INTERACTIONS_SERVER } from '@src/shared/interactions/mcp'
import { asObject } from '@src/shared/util/as-object'

export const FAKE_CODEX_MODEL = 'gpt-test'

const serverEntry = v.object({
  command: v.string(),
  args: v.array(v.string()),
  env: v.record(v.string(), v.string()),
  cwd: v.optional(v.string())
})
const replySchema = v.object({ isError: v.optional(v.boolean()), structuredContent: v.record(v.string(), v.unknown()) })

export interface FakeCodexOptions {
  /** Bietet der Server die Fähigkeit an, wie ein von Ticket 25 qualifizierter? Ohne: wie die echte Erkennung heute. */
  interactions?: boolean
  /** Übergeht der Thread den Server aus `config` (Status ohne Eintrag)? */
  ignoresServers?: boolean
  /** Ansprüche auf Threads, geteilt zwischen Adaptern wie zwischen Prozessen. */
  claims?: Set<string>
}

/** Ein Werkzeugergebnis, wie der Agent es sieht. */
export interface AgentReply {
  isError: boolean
  structured: Record<string, unknown>
}

/** Eine App-Server-Instanz: was sie empfing und der Agent in ihrem Thread. */
export interface FakeAppServer {
  /** Die Methoden in der Reihenfolge, in der der Adapter sie aufrief. */
  readonly methods: string[]
  /** Die Parameter je Aufruf. */
  readonly received: { method: string; params: Record<string, unknown> }[]
  /** Ruft ein Werkzeug von `minimap-interactions` wie ein Modell im Zug. */
  call(name: string, args?: Record<string, unknown>, signal?: AbortSignal): Promise<AgentReply>
  /** Beendet den laufenden Zug. */
  complete(): void
  /** Läuft der MCP-Prozess dieses Threads? */
  readonly connected: boolean
  readonly closed: boolean
  /** Wartet, bis der MCP-Prozess beendet ist; für das Aufräumen der Tests. */
  shutdown(): Promise<void>
}

function threadReply(cwd: unknown, id: string) {
  return {
    cwd,
    approvalPolicy: 'never',
    sandbox: { type: 'readOnly', networkAccess: false },
    thread: { id, modelProvider: 'openai_chatgpt_plan', status: { type: 'idle' }, turns: [] }
  }
}

/** Der Ordner, in dem der simulierte App-Server läuft: außerhalb jeder Umgebung. */
const home = tmpdir()

function appServer(options: FakeCodexOptions, claims: Set<string>, owned: Set<string>, next: () => string) {
  const methods: string[] = []
  const received: FakeAppServer['received'] = []
  let notify: (line: string) => void = () => undefined
  let end: () => void = () => undefined
  let client: Client | undefined
  let threadId: string | undefined
  let turnId: string | undefined
  let closed = false
  let turns = 0
  let stopped: Promise<void> = Promise.resolve()

  /**
   * Startet den Server aus `config`, wenn der Thread ihn nicht übergeht. Ohne `cwd` im Eintrag im Ordner des Threads
   * (`threadCwd`), wie Codex 0.175.0 in der Echtprüfung aus Ticket 25; ein `cwd` im Eintrag gilt vor dem des Threads.
   */
  async function connect(config: unknown, threadCwd: unknown) {
    const raw = asObject(asObject(config)['mcp_servers'])[INTERACTIONS_SERVER]
    const entry = v.safeParse(serverEntry, raw)
    if (!entry.success || options.ignoresServers) return
    const { cwd = typeof threadCwd === 'string' ? threadCwd : home, ...command } = entry.output
    const transport = new StdioClientTransport({ ...command, cwd, stderr: 'pipe' })
    const opened = new Client({ name: 'simulierter-codex', version: qualified })
    await opened.connect(transport)
    client = opened
  }

  async function status() {
    if (!client) return { data: [] }
    const listed = await client.listTools()
    const tools = Object.fromEntries(listed.tools.map((tool) => [tool.name, { name: tool.name }]))
    return { data: [{ name: INTERACTIONS_SERVER, runtimeStatus: 'connected', tools, authStatus: 'unsupported' }] }
  }

  async function answer(method: string, params: Record<string, unknown>): Promise<unknown> {
    switch (method) {
      case 'initialize':
        return { userAgent: 'simulierter-codex', platformOs: 'windows', platformFamily: 'windows' }
      case 'model/list':
        return {
          data: [
            {
              model: FAKE_CODEX_MODEL,
              defaultReasoningEffort: 'low',
              supportedReasoningEfforts: [{ reasoningEffort: 'low' }]
            }
          ]
        }
      case 'thread/start':
        threadId = next()
        await connect(params['config'], params['cwd'])
        return threadReply(params['cwd'], threadId)
      case 'thread/resume':
        threadId = String(params['threadId'])
        await connect(params['config'], params['cwd'])
        return threadReply(params['cwd'], threadId)
      case 'mcpServerStatus/list':
        return status()
      case 'turn/start':
        turnId = `turn-${++turns}`
        return { turn: { id: turnId } }
      default:
        return {}
    }
  }

  const pipe: Pipe = {
    exited: Promise.resolve(),
    async claim(thread) {
      if (closed || claims.has(thread)) return false
      claims.add(thread)
      owned.add(thread)
      return true
    },
    markWriter: async () => ({ dispose: () => undefined }),
    send(line) {
      const data = asObject(JSON.parse(line))
      const method = data['method']
      const id = data['id']
      if (typeof method !== 'string') return
      const params = asObject(data['params'])
      methods.push(method)
      received.push({ method, params })
      if (id === undefined) return
      void answer(method, params).then(
        (result) => !closed && notify(JSON.stringify({ id, result })),
        () => !closed && notify(JSON.stringify({ id, error: { message: 'failed' } }))
      )
    },
    close() {
      if (closed) return
      closed = true
      for (const thread of owned) claims.delete(thread)
      owned.clear()
      stopped = client?.close() ?? stopped
      client = undefined
      end()
    },
    listen(line, finish) {
      notify = line
      end = finish
    }
  }

  const server: FakeAppServer = {
    methods,
    received,
    async call(name, args = {}, signal) {
      if (!client) throw new Error('Kein Server minimap-interactions im Thread')
      const raw = await client.callTool({ name, arguments: args }, undefined, signal ? { signal } : {})
      const reply = v.parse(replySchema, raw)
      return { isError: reply.isError === true, structured: reply.structuredContent }
    },
    complete() {
      if (!turnId) return
      const turn = { id: turnId, status: 'completed' }
      turnId = undefined
      notify(JSON.stringify({ method: 'turn/completed', params: { threadId, turn } }))
    },
    get connected() {
      return !!client
    },
    get closed() {
      return closed
    },
    async shutdown() {
      pipe.close()
      await stopped.catch(() => undefined)
    }
  }
  return { pipe, server }
}

/** Ein Backend für `createCodex` mit simuliertem App-Server; `servers` sind seine Instanzen in Startreihenfolge. */
export function fakeCodexBackend(options: FakeCodexOptions = {}) {
  const claims = options.claims ?? new Set<string>()
  const servers: FakeAppServer[] = []
  const current = async () => ({ token: 'opaque', account: 'one' })
  let threads = 0
  const backend: Backend = {
    access: {
      current,
      signIn: current,
      cancel: () => undefined,
      signingIn: () => false,
      signOut: async () => ({ reason: 'signed-out' })
    },
    models: async () => ({ value: [FAKE_CODEX_MODEL] }),
    version: 'test',
    server: async () => ({
      verified: true,
      version: qualified,
      approval: false,
      workspace: false,
      ...(options.interactions && { interactions: true }),
      connect: async () => {
        const owned = new Set<string>()
        const made = appServer(options, claims, owned, () => `codex-thread-${++threads}`)
        servers.push(made.server)
        return made.pipe
      }
    })
  }
  return {
    backend,
    servers,
    claims,
    latest: () => servers.at(-1),
    /** Beendet alle Instanzen und wartet auf ihre MCP-Prozesse. */
    shutdown: () => Promise.all(servers.map((server) => server.shutdown())).then(() => undefined)
  }
}
