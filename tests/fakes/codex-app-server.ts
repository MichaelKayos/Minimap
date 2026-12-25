/**
 * Ein simulierter Codex-App-Server (agent-driven-interactions/41, agenten-zugriff/27): spricht über die Pipe des
 * Codex-Adapters das JSON-RPC, das `createCodex` braucht (`initialize`, `model/list`, `thread/start`,
 * `thread/resume`, `mcpServerStatus/list`, `turn/start`). Steht der Server `minimap` im `config` des Threads, meldet
 * der Status ihn mit `tools`; einen Prozess startet er nicht.
 *
 * Kein Netz, kein Konto, keine `codex`-CLI und kein `~/.codex`. Ansprüche auf Threads teilen sich die Instanzen
 * über `claims` wie die Dateien unter `minimap-writers` über Prozesse hinweg.
 */
import type { Backend } from '@src/main/adapters/codex/runtime'
import type { Pipe } from '@src/main/adapters/codex/process'
import { qualified } from '@src/main/adapters/codex/protocol'
import type { IssuedSessionServer } from '@src/shared/agent-api/session-server'
import { asObject } from '@src/shared/util/as-object'

export const FAKE_CODEX_MODEL = 'gpt-test'

export interface FakeCodexOptions {
  /** Bietet der Server die Fähigkeit an, wie ein von Ticket 25 qualifizierter? Ohne: wie die echte Erkennung heute. */
  interactions?: boolean
  /** Übergeht der Thread den Server aus `config` (Status ohne Eintrag)? */
  ignoresServers?: boolean
  /** Bekommt der App Server `minimap` (`Pipe.minimap`)? Ohne: Die Agenten-API ist für den Ordner aus. */
  minimap?: Pick<IssuedSessionServer, 'server' | 'variables' | 'missing'>
  /** Die Werkzeuge, die `minimap` gerade nennt. */
  tools?: () => string[]
  /** Die Operationen, die eine Session jetzt hätte (`Backend.operations`). */
  operations?: () => string[]
  /** Womit `thread/start` und `thread/resume` scheitern. */
  threadError?: string
  /** Ansprüche auf Threads, geteilt zwischen Adaptern wie zwischen Prozessen. */
  claims?: Set<string>
}

/** Eine App-Server-Instanz: was sie empfing und der Stand ihres Threads. */
export interface FakeAppServer {
  /** Die Methoden in der Reihenfolge, in der der Adapter sie aufrief. */
  readonly methods: string[]
  /** Die Parameter je Aufruf. */
  readonly received: { method: string; params: Record<string, unknown> }[]
  /** Beendet den laufenden Zug. */
  complete(): void
  readonly closed: boolean
}

function threadReply(cwd: unknown, id: string) {
  return {
    cwd,
    approvalPolicy: 'never',
    sandbox: { type: 'readOnly', networkAccess: false },
    thread: { id, modelProvider: 'openai_chatgpt_plan', status: { type: 'idle' }, turns: [] }
  }
}

function appServer(options: FakeCodexOptions, claims: Set<string>, owned: Set<string>, next: () => string) {
  const methods: string[] = []
  const received: FakeAppServer['received'] = []
  let notify: (line: string) => void = () => undefined
  let end: () => void = () => undefined
  let listed: string[] | undefined
  let threadId: string | undefined
  let turnId: string | undefined
  let closed = false
  let turns = 0

  /** Codex fragt die Werkzeuge einmal je App Server und übergeht `list_changed` (gemessen, agenten-zugriff/23). */
  function connect(config: unknown) {
    if (options.threadError) throw new Error(options.threadError)
    const entry = asObject(asObject(config)['mcp_servers'])['minimap']
    if (entry && !options.ignoresServers) listed ??= options.tools?.() ?? ['view_show', 'interactions_create']
  }

  function status() {
    if (!listed) return { data: [] }
    const tools = Object.fromEntries(listed.map((name) => [name, { name }]))
    return { data: [{ name: 'minimap', runtimeStatus: 'connected', tools, authStatus: 'unsupported' }] }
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
        connect(params['config'])
        return threadReply(params['cwd'], threadId)
      case 'thread/resume':
        threadId = String(params['threadId'])
        connect(params['config'])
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
    ...(options.minimap && { minimap: options.minimap }),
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
        (error: Error) => !closed && notify(JSON.stringify({ id, error: { message: error.message } }))
      )
    },
    close() {
      if (closed) return
      closed = true
      for (const thread of owned) claims.delete(thread)
      owned.clear()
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
    complete() {
      if (!turnId) return
      const turn = { id: turnId, status: 'completed' }
      turnId = undefined
      notify(JSON.stringify({ method: 'turn/completed', params: { threadId, turn } }))
    },
    get closed() {
      return closed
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
    ...(options.operations && { operations: options.operations }),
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
  return { backend, servers, claims, latest: () => servers.at(-1) }
}
