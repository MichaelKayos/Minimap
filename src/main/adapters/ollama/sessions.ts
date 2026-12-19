/**
 * Die Gespräche des Anbieters „Ollama“ hinter dem nativen Port: Öffnen legt die Kontextdatei an, Fortsetzen nach
 * einem Neustart liest sie (G22), Löschen der Session entfernt sie (G10). Je Session und je Thread höchstens ein
 * offenes Gespräch; dass nur ein Fenster schreibt, sichert zusätzlich der Besitzschutz des Hauptprozesses.
 */
import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import type { SessionId } from '../../../shared/brands'
import type { NativeOpen, NativeResume } from '../../../shared/sessions/native-provider'
import type { NativeEvent, NativeSnapshot } from '../../../shared/sessions/native-session'
import { threadId as threadSchema, type providerId } from '../../../shared/sessions/native-values'
import type { MailToolHandler, NativeAgentProvider, NativeReply } from '../../ports/native-agent-provider'
import { ollamaConversation, type ConversationDeps, type OllamaConversation } from './conversation'
import type { OllamaContext } from './context-store'

type Emit = (event: NativeEvent) => void
type Ports = Pick<
  NativeAgentProvider,
  'open' | 'resume' | 'start' | 'interrupt' | 'answer' | 'close' | 'forget' | 'bindMail' | 'supportsMail'
>

export function ollamaSessions(shared: Omit<ConversationDeps, 'mail'>, id: v.InferOutput<typeof providerId>) {
  const conversations = new Map<SessionId, OllamaConversation>()
  // Die Mail-Werkzeuge (ollama-integration/10): derselbe Handler wie bei Codex, über `bindMail`.
  let handler: MailToolHandler | undefined
  const deps: ConversationDeps = { ...shared, mail: () => handler }
  const threadsInUse = () => new Set([...conversations.values()].map((item) => item.threadId))

  function bind(
    input: NativeOpen | NativeResume,
    thread: NativeSnapshot['threadId'],
    context: OllamaContext,
    emit: Emit
  ): NativeReply<NativeSnapshot> {
    if (conversations.has(input.sessionId) || threadsInUse().has(thread)) return { reason: 'busy' }
    const snapshot = {
      phase: 'free' as const,
      sessionId: input.sessionId,
      providerId: id,
      accountId: input.accountId,
      threadId: thread,
      sequence: 'sequence' in input ? input.sequence : 0,
      lastRun: 'lastRun' in input ? input.lastRun : null
    }
    const conversation = ollamaConversation(deps, snapshot, input.cwd, context, emit, () => {
      if (conversations.get(input.sessionId) === conversation) conversations.delete(input.sessionId)
    })
    conversations.set(input.sessionId, conversation)
    return { value: snapshot }
  }

  async function open(input: NativeOpen, emit: Emit): Promise<NativeReply<NativeSnapshot>> {
    if (conversations.has(input.sessionId)) return { reason: 'busy' }
    const thread = v.parse(threadSchema, randomUUID())
    const context: OllamaContext = { model: null, messages: [] }
    if (!(await deps.store.write(thread, context))) return { reason: 'storage' }
    return bind(input, thread, context, emit)
  }

  async function resume(input: NativeResume, emit: Emit): Promise<NativeReply<NativeSnapshot>> {
    if (conversations.has(input.sessionId) || threadsInUse().has(input.threadId)) return { reason: 'busy' }
    const read = await deps.store.read(input.threadId)
    if ('reason' in read) return { reason: read.reason === 'missing' ? 'session-not-found' : read.reason }
    return bind(input, input.threadId, read.value, emit)
  }

  const ports: Ports = {
    open,
    resume,
    start: async (input) => conversations.get(input.sessionId)?.start(input) ?? { reason: 'wrong-session' },
    interrupt: async (input) => conversations.get(input.sessionId)?.interrupt(input.runId) ?? { reason: 'wrong-run' },
    answer: async (input) => conversations.get(input.sessionId)?.answer(input) ?? { reason: 'wrong-run' },
    async close(sessionId) {
      const conversation = conversations.get(sessionId)
      if (!conversation) return { reason: 'wrong-session' }
      await conversation.close()
      return { value: true }
    },
    bindMail(next) {
      handler = next
      return {
        dispose() {
          if (handler === next) handler = undefined
        }
      }
    },
    supportsMail: (sessionId) => !!handler && conversations.has(sessionId),
    async forget(sessionId, thread) {
      await conversations
        .get(sessionId)
        ?.close()
        .catch(() => undefined)
      await deps.store.remove(thread)
    }
  }
  return {
    ports,
    /** Der Systemprompt des letzten Laufs der Session (G17), für die Session-Details (ollama-integration/08). */
    prompt: (sessionId: SessionId) => conversations.get(sessionId)?.prompt(),
    dispose: () => Promise.all([...conversations.values()].map((item) => item.close())).then(() => undefined)
  }
}
