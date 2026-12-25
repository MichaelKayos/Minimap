/**
 * Die Laufzeit der Agenten mit Ersatz für alles Äußere: Chats im Speicher (sie legen eine Antwort je Schlüssel einmal
 * an, wie die Inbox), Dateien im Speicher und ein Anbieter, dessen Turns der Test beendet. `restart` baut eine neue
 * Laufzeit über denselben Dateien und Chats, wie nach einem Absturz.
 */
import { vi } from 'vitest'
import { createAgentRuntime, type AgentOperations, type AgentRuntime } from '@src/main/agents'
import type { AgentChatMessage, AgentChatReply, AgentChats, AgentPauseListener } from '@src/main/ports/agent-chats'
import type { AgentTurns } from '@src/main/ports/agent-provider'
import type { TurnEvent, TurnInput } from '@src/shared/agent-provider'
import type { AgentDefinition } from '@src/shared/agents/model'
import { shippedAgent } from '@src/shared/agents/shipped'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { catalogueTexts } from '@src/shared/prompts/text-of'
import { memoryFiles } from '@tests/fakes/memory-files'

export const ROOT = absolutePath('/projects/demo')
export const TOKEN = 'mma_token'

interface Turn {
  input: TurnInput
  signal: AbortSignal
  /** Beendet den Turn mit diesen Ereignissen. */
  finish(...events: TurnEvent[]): void
}

export const answer = (body: string): TurnEvent => ({ kind: 'result', decision: { kind: 'reply', body } })

function heldTurns(turns: Turn[]): AgentTurns {
  return {
    async *startTurn(input, signal) {
      const events = await new Promise<TurnEvent[]>((resolve) => {
        turns.push({ input, signal, finish: (...given) => resolve(given) })
        signal.addEventListener('abort', () => resolve([{ kind: 'failure', reason: 'canceled' }]), { once: true })
      })
      yield { kind: 'session-bound', sessionId: input.session.id }
      yield* events
    }
  }
}

export function agentBench({
  agents = [shippedAgent],
  files = memoryFiles({ 'README.md': '# Demo' })
}: { agents?: readonly AgentDefinition[]; files?: ReturnType<typeof memoryFiles> } = {}) {
  const open: AgentChatMessage[] = []
  const replies: (AgentChatReply & { agentId: string })[] = []
  const turns: Turn[] = []
  const ended: string[] = []
  const state = {
    brain: true,
    view: 'Board' as string | undefined,
    refuse: undefined as 'chat-archived' | undefined,
    chats: true,
    journalName: 'j1',
    activation: undefined as string | undefined,
    agents,
    busy: false,
    /** Das Projekt hat inzwischen ein eigenes Profil mit der Kennung des Agenten. */
    profile: false,
    /** Wem die Adresse gehört, ist gerade nicht zu sagen, etwa während eines Commits (`.git/index.lock`). */
    unsure: false,
    /** Ebenso, was offen ist: Der Commit begann erst nach der Frage nach der Adresse. */
    unreadable: false,
    /** `open` nennt wie die Inbox nur Nachrichten ohne Antwort; sonst alle, und nur das Journal schützt vor der zweiten. */
    hidesAnswered: false,
    /** Die Pause der ganzen Inbox und die einzelner Chats; der Test meldet eine Änderung mit `pause` oder `emergency`. */
    paused: false,
    pausedChats: [] as string[]
  }
  const followers = new Set<AgentPauseListener>()
  const chats = {
    rootOf: vi.fn<AgentChats['rootOf']>(async () => {
      if (state.unsure) return { reason: 'unavailable' }
      return state.profile ? undefined : ROOT
    }),
    open: vi.fn<AgentChats['open']>(async () =>
      state.unreadable
        ? { reason: 'unavailable' }
        : open.filter(({ id }) => !state.hidesAnswered || !replies.some(({ message }) => message === id))
    ),
    reply: vi.fn(async (_root: string, agentId: string, { earlier = [], ...reply }: AgentChatReply) => {
      if (state.refuse) return { reason: state.refuse }
      // Wie die Inbox: Eine eigene Antwort legt sie nicht noch einmal an, neben eine fremde schreibt sie keine.
      const there = replies.filter(({ message }) => message === reply.message).map(({ key }) => key)
      if (there.every((key) => earlier.includes(key))) replies.push({ ...reply, agentId })
      return { ok: true as const }
    }),
    paused: vi.fn<AgentChats['paused']>(async () => {
      const { paused, pausedChats } = state
      return (chat) => paused || pausedChats.includes(chat)
    }),
    halt: async () => undefined,
    follow(listener: AgentPauseListener) {
      followers.add(listener)
      return { dispose: () => void followers.delete(listener) }
    }
  }
  const read = vi.fn<AgentOperations['read']>(async () =>
    state.view === undefined ? { reason: 'no-window' } : { text: state.view }
  )
  const changed = vi.fn()
  let ids = 0
  let runtime!: AgentRuntime
  function restart(): AgentRuntime {
    runtime = createAgentRuntime({
      chats: () => (state.chats ? chats : undefined),
      files,
      journalName: async () => state.journalName,
      operations: { read },
      thoughts: {
        connected: async () => state.brain,
        turns: heldTurns(turns),
        reserve: () => (state.busy ? undefined : { dispose: () => undefined }),
        access: ({ sessionId, agentId }) => ({
          server: { command: 'minimap', args: ['--minimap-mcp-server=minimap'] },
          variables: { MINIMAP_AGENT_TOKEN: `${TOKEN}_${agentId}` },
          end: () => void ended.push(sessionId)
        }),
        promptText: catalogueTexts('de')
      },
      definitions: () => state.agents,
      activation: () => state.activation,
      changed,
      now: () => 1_000,
      uuid: () => `00000000-0000-4000-8000-${String(++ids).padStart(12, '0')}`,
      log: { error: vi.fn() }
    })
    return runtime
  }
  restart()
  return {
    ...{ state, files, changed, chats, read, replies, turns, ended, restart },
    get runtime() {
      return runtime
    },
    /** Der Mensch schreibt; die Inbox meldet es. `environment`: aus welchem Fenster, wenn die Inbox es weiß. */
    write(id: string, text = `Frage ${id}`, chat = 'c1', environment?: AbsolutePath) {
      open.push({ chat, id, text, ...(environment && { environment }) })
      runtime.messageReceived(ROOT)
    },
    /** Pausieren oder Fortsetzen, ohne eine neue Nachricht: die ganze Inbox oder nur diese Chats. */
    pause(what: boolean | string[]) {
      if (typeof what === 'boolean') state.paused = what
      else state.pausedChats = what
      for (const { changed: notify } of followers) notify(ROOT)
    },
    /** „Notstopp in allen Ordnern“: Wie in der Inbox hält `paused` schon alles an, wenn laufende Arbeit abbricht. */
    emergency() {
      this.pause(true)
      for (const { emergency } of followers) emergency(ROOT)
    },
    followers,
    forget: (id: string) =>
      void open.splice(
        open.findIndex((message) => message.id === id),
        1
      ),
    journal: () =>
      [...files.contents()].flatMap(([path, data]) =>
        path.endsWith('.jsonl') ? [{ path, lines: new TextDecoder().decode(data).trimEnd().split('\n') }] : []
      ),
    overview: async () => (await runtime.overview(ROOT))[0]
  }
}
