/**
 * Die Anbieter der Inbox mit ihrem echten Adapter über einer simulierten Gegenseite (agent-inbox/17): Claude Code über
 * `claude -p`, Codex über seinen App Server, Ollama über `/api/chat` (agent-inbox/61), Gemini über `agy --print`
 * (agent-inbox/60). Ein Test sagt nur, was das Modell tut; Format, Fehler und Prozessende kommen von der jeweiligen CLI.
 * So laufen Zustellung und Wiederanlauf im selben Test gegen jeden.
 */
import { randomUUID } from 'node:crypto'
import { claudeTurns } from '@src/main/adapters/claude-provider/turns'
import { geminiTurns } from '@src/main/adapters/gemini-provider/turns'
import { turnStore } from '@src/main/adapters/ollama/context-store'
import type { AgentTurns } from '@src/main/ports/agent-provider'
import type { ClaudeProcess } from '@src/main/ports/claude-cli'
import { cliCallsOver } from './cli-calls'
import { decides, fakeCodexTurnServer } from './codex-turn-server'
import { agyCalls } from './agy-calls'
import { fakeOllamaTurns, type OllamaStep } from './ollama-turns'

/** Was das Modell in einem Turn tut; `hang`: Es antwortet nicht mehr. */
export type ModelStep = Record<string, unknown> | 'hang' | 'permission' | 'rate-limited' | 'signed-out' | 'crash'
/** Das Programm der Inbox-Werkzeuge für Turns in V2; es startet hier nie. */
const PROGRAM = process.platform === 'win32' ? 'C:\\Minimap\\minimap-inbox.exe' : '/opt/minimap/minimap-inbox'

interface SeenTurn {
  text: string
  sessionId: string
  resumed: boolean
}
type Model = (turn: SeenTurn) => ModelStep

export interface ProviderBench {
  turns: AgentTurns
  /** Die Turns, die das Modell erreicht haben. */
  seen: SeenTurn[]
  /** Die CLI kennt danach keinen ihrer Verläufe mehr. */
  forget(): void
  /** Laufende Prozesse der CLI. */
  alive(): number
}

/** Was `claude -p` am Ende meldet, wenn der Turn keine Entscheidung bringt. */
const CLAUDE_ENDS = {
  'rate-limited': { is_error: true, errors: ['API Error: 429 Too Many Requests'] },
  'signed-out': { is_error: true, errors: ['Not logged in'] },
  permission: { permission_denials: [{}], structured_output: { kind: 'no_reply' } }
}
const claudeEnd = (step: Exclude<ModelStep, 'hang' | 'crash'>): object =>
  typeof step === 'string' ? CLAUDE_ENDS[step as keyof typeof CLAUDE_ENDS] : { structured_output: step }

/** Fertig, sobald jemand abbricht. */
const aborted = (signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) resolve()
    signal.addEventListener('abort', () => resolve(), { once: true })
  })

function claudeBench(model: Model): ProviderBench {
  const seen: SeenTurn[] = []
  const sessions = new Set<string>()
  let alive = 0
  const run: NonNullable<ClaudeProcess['printClaude']> = async (args, options, stdout) => {
    const write = (value: object) => stdout(JSON.stringify(value) + '\n')
    const ended = (exitCode: number, stderr = '') => ({ exitCode, stderr })
    if (args.includes('auth')) {
      write({ loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' })
      return ended(0)
    }
    const resumed = args.includes('--resume')
    const sessionId = args[args.indexOf(resumed ? '--resume' : '--session-id') + 1]!
    if (resumed && !sessions.has(sessionId)) return ended(1, 'No conversation found with session ID: ' + sessionId)
    sessions.add(sessionId)
    const turn = { text: options.stdin, sessionId, resumed }
    seen.push(turn)
    write({ type: 'system', subtype: 'init', session_id: sessionId })
    const step = model(turn)
    if (step === 'hang') {
      alive++
      await aborted(options.signal)
      alive--
      return { reason: 'canceled' }
    }
    if (step === 'crash') return ended(1)
    const end = claudeEnd(step)
    write({ type: 'result', is_error: false, session_id: sessionId, ...end })
    return ended('is_error' in end ? 1 : 0)
  }
  const policy = { available: async () => true, permissions: async () => ({}), managedMcpCommand: async () => PROGRAM }
  const turns = claudeTurns(cliCallsOver(run), policy)
  return { turns, seen, forget: () => sessions.clear(), alive: () => alive }
}

/** Was Codex in diesem Turn abweist: in V2 eine Rückfrage eines MCP-Servers, ohne Shell ein Pfad außerhalb, sonst ein Befehl. */
async function refused(turn: Parameters<ReturnType<typeof decides>>[0]) {
  if (turn.env['MINIMAP_INBOX_TURN']) await turn.ask('mcpServer/elicitation/request')
  else if (JSON.stringify(turn.thread).includes('minimap_folder')) turn.reachOutside()
  else await turn.ask('item/commandExecution/requestApproval')
}

function codexBench(model: Model): ProviderBench {
  const seen: SeenTurn[] = []
  const known = new Set<string>()
  const server = fakeCodexTurnServer({
    async model(turn) {
      const { text, threadId } = turn
      const seenTurn = { text, sessionId: threadId, resumed: known.has(threadId) }
      known.add(threadId)
      seen.push(seenTurn)
      const step = model(seenTurn)
      if (step === 'hang') return
      if (step === 'crash') turn.crash()
      else if (step === 'rate-limited') turn.complete({ message: 'x', codexErrorInfo: 'usageLimitExceeded' })
      else if (step === 'signed-out') turn.complete({ message: 'x', codexErrorInfo: 'unauthorized' })
      else if (step === 'permission') {
        await refused(turn)
        decides({ kind: 'no_reply' })(turn)
      } else decides(step)(turn)
    }
  })
  return {
    turns: server.turns({ inboxProgram: async () => PROGRAM }),
    seen,
    forget: () => server.threads.clear(),
    alive: server.alive
  }
}

/** `folder`: Die Verläufe liegen dort in echten Dateien statt im Speicher und überleben einen Absturz. */
function ollamaBench(model: Model, folder?: string): ProviderBench {
  const seen: SeenTurn[] = []
  /** Der laufende Turn und was sein Modell tut; jede weitere Anfrage desselben Turns antwortet gleich. */
  let turn: SeenTurn | undefined
  let step: ModelStep = 'crash'
  const ollama = fakeOllamaTurns(
    {
      model({ messages }): OllamaStep {
        const last = messages.at(-1)!
        if (turn && !seen.includes(turn)) {
          turn.text = last.content
          seen.push(turn)
          step = model(turn)
          if (step === 'permission') return { calls: [{ name: 'read_file', arguments: { path: '../geheim.txt' } }] }
        }
        if (step === 'permission') return { text: '{"kind":"no_reply"}' }
        if (step === 'crash') return 'server-gone'
        return typeof step === 'string' ? step : { text: JSON.stringify(step) }
      }
    },
    folder === undefined ? {} : { store: turnStore(folder) }
  )
  return {
    turns: {
      startTurn(input, signal) {
        turn = { text: '', sessionId: input.session.id, resumed: input.session.kind === 'resume' }
        // Ollama hat kein Standardmodell; das Profil nennt eines.
        return ollama.turns.startTurn({ ...input, model: 'qwen3:1.7b' }, signal)
      }
    },
    seen,
    forget: () => ollama.contexts.clear(),
    alive: ollama.alive
  }
}

/**
 * `agy`, wie Adapter und Dokumentation es kennen; `agy` selbst lief hier nie. Was es bei einer abgelehnten Berechtigung
 * meldet, ist nicht gemessen, darum gibt es den Schritt `permission` nicht.
 */
function geminiBench(model: Model): ProviderBench {
  const seen: SeenTurn[] = []
  const conversations = new Set<string>()
  let alive = 0
  const calls = agyCalls({}, async (_program, args, { signal }, stdout) => {
    const write = (value: object) => stdout(JSON.stringify(value) + '\n')
    const ended = (exitCode: number, stderr = '') => ({ exitCode, stderr })
    const at = args.indexOf('--resume')
    const resumed = at >= 0
    const sessionId = resumed ? args[at + 1]! : randomUUID()
    if (resumed && !conversations.has(sessionId)) return ended(1, 'conversation not found')
    conversations.add(sessionId)
    const text = args.find((arg) => arg.startsWith('--print='))!.slice('--print='.length)
    const turn = { text, sessionId, resumed }
    seen.push(turn)
    write({ event: 'init', conversation_id: sessionId })
    const step = model(turn)
    if (step === 'permission') throw new Error('Bei agy nicht gemessen')
    if (step === 'hang') {
      alive++
      await new Promise<void>((resolve) => {
        if (signal.aborted) resolve()
        signal.addEventListener('abort', () => resolve(), { once: true })
      })
      alive--
      return { reason: 'canceled' }
    }
    if (step === 'crash') return ended(1)
    if (step === 'rate-limited') return ended(1, 'Error 429: RESOURCE_EXHAUSTED')
    if (step === 'signed-out') return ended(1, 'Error 401: not signed in, please run agy login')
    write({ event: 'result', result: { conversation_id: sessionId, status: 'SUCCESS', structured_output: step } })
    return ended(0)
  })
  const turns = geminiTurns({ calls, access: async () => 'signed-in' })
  return { turns, seen, forget: () => conversations.clear(), alive: () => alive }
}

/**
 * `profiles`: die Rechte, die der Anbieter hat. `account`: Minimap kennt sein Konto, und dessen Sperre hält ihn auf.
 * `denies`: Eine abgelehnte Berechtigung ist belegt; bei `agy` fehlt die Messung (agent-inbox/60).
 */
export const inboxProviders = [
  {
    provider: 'claude-code',
    bench: claudeBench,
    profiles: ['read-only', 'workspace', 'full'],
    account: true,
    denies: true
  },
  { provider: 'codex', bench: codexBench, profiles: ['read-only', 'workspace', 'full'], account: true, denies: true },
  { provider: 'ollama', bench: ollamaBench, profiles: ['read-only', 'workspace'], account: false, denies: true },
  {
    provider: 'gemini',
    bench: geminiBench,
    profiles: ['read-only', 'workspace', 'full'],
    account: false,
    denies: false
  }
] as const
