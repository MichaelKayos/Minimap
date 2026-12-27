/**
 * Der App Server von Codex für Agenten-Turns, simuliert (agent-inbox/17): dieselben Antworten und Fehler, die `codex`
 * 0.175.0 in den Messungen des Tickets gab, ohne Prozess, Netz oder Konto. Über ihm läuft der echte Adapter
 * (`codexTurns`), damit die Vertragstests der Inbox Codex prüfen und nicht einen Ersatz seines Ports. Den Chat
 * simuliert `codex-app-server.ts`.
 */
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ServerStart, Pipe } from '@src/main/adapters/codex/process'
import { codexTurns, type CodexTurnsDeps } from '@src/main/adapters/codex/agent-turns'
import { qualified } from '@src/main/adapters/codex/protocol'
import { asObject } from '@src/shared/util/as-object'
import { folderCall } from './folder-server'
import { CODEX, codexCalls } from './codex-calls'
import { programsOver } from './programs'

type Params = Record<string, unknown>
/** Der Startdienst mit einem gefundenen `codex` in der gemessenen Version. */
const installed = () =>
  codexCalls({
    programs: programsOver({ find: async () => ({ file: CODEX }), version: async () => 'codex-cli ' + qualified })
  })

type Turn = {
  /** Die Eingabe des Turns als Text. */
  readonly text: string
  readonly threadId: string
  readonly start: Params
  readonly thread: Params
  readonly env: Readonly<Record<string, string>>
  /** Eine Meldung ohne Antwort, mit Thread und Turn. */
  notify(method: string, params?: Params): void
  /** Eine Anfrage an den Client und seine Antwort. */
  ask(method: string, params?: Params): Promise<Params>
  /** Ein Aufruf eines Ordnerwerkzeugs, das den Pfad außerhalb abweist, wie Codex ihn meldet. */
  reachOutside(server?: string): void
  /** Ruft ein Ordnerwerkzeug über den echten Server auf, gestartet mit der Umgebung, die der Thread ihm gibt. */
  useFolder(tool: string, input: Params): Promise<void>
  /** Die Antwort des Modells, erst als Teile, dann ganz. */
  say(text: string): void
  complete(error?: Params): void
  /** Der Prozess endet mitten im Turn. */
  crash(): void
}

export interface FakeTurnServerOptions {
  /** Was das Modell in jedem Turn tut; ohne Ende bleibt der Turn offen. */
  model?: (turn: Turn) => void | Promise<void>
  /** Das Konto der CLI; `null`: abgemeldet. */
  account?: Params | null
  /** Antworten, die von den gemessenen abweichen, je Methode. */
  replies?: Record<string, (params: Params) => Params>
  /** Schichten aus `config/read`; ohne Angabe die des Nutzers und des Projekts nach Codex' eigener Vertrauensregel. */
  layers?: Params[]
  servers?: Record<string, Params>
  /** Ein verlangter MCP-Server startet nicht; so antwortet Codex dann (gemessen mit 0.175.0). */
  brokenServer?: boolean
  /** `CODEX_HOME`, wie `initialize` es nennt. */
  codexHome?: string
  /** Der Prozess beendet sich nicht. */
  hangs?: boolean
}

/** Die zwei gemessenen Gründe, aus denen Codex die Schicht eines Projekts auslässt. */
const MARKED =
  'c:\\repo is marked as untrusted in the effective configuration. To load project-local config, update it.'
const UNDECIDED = 'To load project-local config, hooks, and exec policies, add c:\\repo as a trusted project.'

export const CODEX_PROJECT_LAYER = {
  name: { type: 'project', dotCodexFolder: '/repo/.codex' },
  disabledReason: MARKED
}

/** So schreibt Codex unter Windows den Schlüssel in `projects`: nur A bis Z klein (gemessen mit `Übung`). */
const trustKey = (cwd: string) => cwd.replaceAll('/', '\\').replace(/[A-Z]/g, (letter) => letter.toLowerCase())

/** Der leere Startordner der Turns und der Server der Ordnerwerkzeuge; er startet hier nie. */
export const FAKE_HOME = join(tmpdir(), 'minimap-codex-turn-start')
export const FOLDER_SERVER = { command: '/opt/minimap', args: ['--minimap-mcp-server=folder'] }

export function fakeCodexTurnServer(options: FakeTurnServerOptions = {}) {
  /** Die Verläufe der CLI, geteilt von allen Prozessen, und wer gerade schreibt. */
  const threads = new Set<string>()
  const writers = new Set<string>()
  const received: { method: string; params: Params }[] = []
  const starts: ServerStart[] = []
  /** Ordner, die Codex selbst als vertraut in `config.toml` des Nutzers eintrug. */
  const trusted = new Set<string>()
  /** Vom Nutzer archivierte Verläufe. */
  const archived = new Set<string>()
  let count = 0
  let alive = 0

  function open(start: ServerStart): Pipe {
    starts.push(start)
    alive++
    let notify: (line: string) => void = () => undefined
    let end: () => void = () => undefined
    let closed = false
    let thread: Params = {}
    let threadId = ''
    let turnId = ''
    let asked = 0
    let exit: () => void = () => undefined
    const exited = new Promise<void>((resolve) => {
      exit = resolve
    })
    const answers = new Map<unknown, (reply: Params) => void>()
    const emit = (body: Params) => {
      if (!closed) notify(JSON.stringify(body))
    }
    const finish = (turn: Params) => {
      emit({ method: 'turn/completed', params: { threadId, turn: { id: turnId, items: [], ...turn } } })
      turnId = ''
    }

    function projectLayer(cwd: string) {
      const key = trustKey(cwd)
      const marked = start.plan.args.some((arg) => arg.startsWith('projects=') && arg.includes(JSON.stringify(key)))
      const disabledReason = marked ? MARKED : trusted.has(key) ? null : UNDECIDED
      return { ...CODEX_PROJECT_LAYER, disabledReason }
    }

    function openThread(params: Params, id: string) {
      const cwd = String(params['cwd'])
      // Ohne Entscheidung zum Vertrauen trägt Codex den Ordner beim Öffnen eines schreibenden Threads selbst ein.
      if (params['sandbox'] !== 'read-only' && projectLayer(cwd).disabledReason === UNDECIDED)
        trusted.add(trustKey(cwd))
      threadId = id
      thread = params
      writers.add(id)
      const write = params['sandbox'] === 'workspace-write'
      return {
        model: params['model'] ?? 'gpt-test',
        modelProvider: params['modelProvider'],
        approvalPolicy: params['approvalPolicy'],
        approvalsReviewer: params['approvalsReviewer'],
        sandbox: { type: write ? 'workspaceWrite' : 'readOnly', networkAccess: false },
        thread: { id }
      }
    }

    const methods: Record<string, (params: Params) => Params> = {
      initialize: () => ({ codexHome: options.codexHome ?? '/codex', platformOs: 'linux', platformFamily: 'unix' }),
      'account/read': () => ({ account: options.account === undefined ? { type: 'chatgpt' } : options.account }),
      'config/read': (params) => ({
        config: { mcp_servers: options.servers ?? {} },
        layers: options.layers ?? [{ name: { type: 'user' } }, projectLayer(String(params['cwd']))]
      }),
      'model/list': () => ({
        data: [
          { model: 'gpt-test', supportedReasoningEfforts: [{ reasoningEffort: 'low' }, { reasoningEffort: 'high' }] }
        ]
      }),
      'thread/start'(params) {
        if (options.brokenServer && JSON.stringify(params).includes('"required":true'))
          throw { code: -32603, message: 'required MCP servers failed to initialize' }
        const id = `01a2a7f4-0000-7000-8000-${String(++count).padStart(12, '0')}`
        threads.add(id)
        return openThread(params, id)
      },
      'thread/resume'(params) {
        const id = String(params['threadId'])
        if (archived.has(id)) {
          const message = `session ${id} is archived. Run \`codex unarchive ${id}\` to unarchive it first.`
          throw { code: -32600, message }
        }
        if (!threads.has(id)) throw { code: -32600, message: `no rollout found for thread id ${id}` }
        if (writers.has(id)) throw { code: -32600, message: `thread ${id} already has an active writer` }
        return openThread(params, id)
      },
      'turn/start'(params) {
        turnId = 'turn-' + ++count
        const input = params['input'] as { text: string }[]
        const turn: Turn = {
          text: input.map(({ text }) => text).join(''),
          threadId,
          start: params,
          thread,
          env: start.plan.environment as Record<string, string>,
          notify: (method, extra = {}) => emit({ method, params: { threadId, turnId, ...extra } }),
          ask: (method, extra = {}) =>
            new Promise((resolve) => {
              const id = 'anfrage-' + ++asked
              answers.set(id, resolve)
              emit({ id, method, params: { threadId, turnId, itemId: 'item', ...extra } })
            }),
          reachOutside(server = 'minimap_folder') {
            const result = { isError: true, content: [], structuredContent: { reason: 'outside' } }
            const item = { type: 'mcpToolCall', id: 'ruf', server, tool: 'read_file', status: 'failed', result }
            turn.notify('item/completed', { item })
          },
          async useFolder(tool, input) {
            const servers = asObject(asObject(thread['config'])['mcp_servers'])
            const env = asObject(asObject(servers['minimap_folder'])['env']) as Record<string, string>
            const result = await folderCall(env, tool, input)
            const item = { type: 'mcpToolCall', id: 'ruf', server: 'minimap_folder', tool, status: 'completed', result }
            turn.notify('item/completed', { item })
          },
          say(text) {
            const itemId = 'nachricht-' + ++count
            for (const part of text.match(/[\s\S]{1,7}/g) ?? [])
              turn.notify('item/agentMessage/delta', { itemId, delta: part })
            turn.notify('item/completed', { item: { type: 'agentMessage', id: itemId, text } })
          },
          crash: () => close(),
          complete(error) {
            const last = { inputTokens: 10, outputTokens: 2 }
            turn.notify('thread/tokenUsage/updated', { tokenUsage: { last } })
            finish({ status: error ? 'failed' : 'completed', error: error ?? null })
          }
        }
        // Erst die Antwort auf `turn/start`, dann das Modell.
        const current = turnId
        setTimeout(() => {
          if (!closed && turnId === current) void options.model?.(turn)
        })
        return { turn: { id: turnId, status: 'inProgress' } }
      },
      'turn/interrupt'() {
        setTimeout(() => finish({ status: 'interrupted', error: null }))
        return {}
      }
    }

    function close() {
      if (closed) return
      closed = true
      if (!options.hangs) {
        alive--
        writers.delete(threadId)
        exit()
      }
      end()
    }

    return {
      exited,
      claim: async () => true,
      markWriter: async () => undefined,
      send(line) {
        const { id, method, params, result, error } = asObject(JSON.parse(line))
        if (typeof method !== 'string') {
          answers.get(id)?.(asObject(result ?? { error }))
          answers.delete(id)
          return
        }
        const given = asObject(params)
        received.push({ method, params: given })
        if (id === undefined) return
        queueMicrotask(() => {
          try {
            const reply = (options.replies?.[method] ?? methods[method])?.(given)
            emit(reply ? { id, result: reply } : { id, error: { code: -32601, message: 'unknown' } })
          } catch (problem) {
            emit({ id, error: problem })
          }
        })
      },
      close,
      listen(line, finished) {
        notify = line
        end = finished
      }
    }
  }

  return {
    open,
    threads,
    writers,
    received,
    starts,
    trusted,
    archived,
    /** Laufende Prozesse; nach jedem Turn keine. */
    alive: () => alive,
    paramsOf: (method: string) => received.filter((call) => call.method === method).map((call) => call.params),
    /** Der echte Adapter über diesem Server und dem echten Startdienst. */
    turns: (deps: Partial<CodexTurnsDeps> = {}) =>
      codexTurns({ calls: installed(), platform: 'win32', open, home: FAKE_HOME, folderServer: FOLDER_SERVER, ...deps })
  }
}

/** Ein Modell, das jeden Turn mit dieser Entscheidung beendet, in der strengen Form von `outputSchema`. */
export const decides =
  (decision: Params) =>
  (turn: Turn): void => {
    turn.say(JSON.stringify({ kind: null, body: null, target: null, targets: null, ...decision }))
    turn.complete()
  }
