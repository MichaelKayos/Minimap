/**
 * Führt einen beschlossenen Gedanken aus (agents-actors-and-personas/71): in der Session des Chats, wenn sie in
 * derselben Umgebung begann, sonst in einer neuen. Vor jedem Turn steht sein Beginn im Journal (`begun`). Kam
 * inzwischen eine Pause, nimmt er den Beginn zurück (`withdrawn`) und wartet auf das Fortsetzen. Den Turn selbst führt
 * `thought.ts` aus, das Ergebnis nimmt die Laufzeit (`runtime.ts`).
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { ChatWorld, PlannedEffect } from '../../shared/agents/world'
import { runThought, type AgentThoughts, type ThoughtEnd } from './thought'

export interface ThoughtSession {
  kind: 'new' | 'resume'
  id: SessionId
}

interface Thinking {
  thoughts: AgentThoughts
  agentId: string
  chat: string
  /** Der Stand des Chats, jeweils der neueste. */
  known(): ChatWorld | undefined
  /** Schreibt den Beginn ins Journal; `false`: Der Agent ruht, und nichts beginnt. */
  begun(session: { id: SessionId; environment: AbsolutePath }): Promise<boolean>
  /** Hält der Nutzer den Chat gerade an? */
  halted(): Promise<boolean>
  /** Schreibt ins Journal, dass der Beginn nicht zählt: Kein Turn lief, der Gedanke ist wieder nur beschlossen. */
  withdrawn(): Promise<unknown>
  now(): number
  uuid(): string
}

type Attempt = ThoughtEnd | { waits: ThoughtSession } | undefined

/**
 * Das Ende mit der Umgebung, in der die Session liegt. `waits`: Eine Pause kam dazwischen, und mit dieser `session`
 * geht es weiter. `undefined`: Der Agent ruht.
 */
export async function think(
  { thoughts, agentId, chat, known, begun, halted, withdrawn, now, uuid }: Thinking,
  { effectId, message: about, view }: Extract<PlannedEffect, { kind: 'start-thought' }>,
  signal: AbortSignal,
  given?: ThoughtSession
): Promise<(ThoughtEnd & { environment: AbsolutePath }) | { waits: ThoughtSession } | undefined> {
  const message = known()?.messages.find(({ id }) => id === about)
  if (!message) return undefined
  const { text } = message
  const environment = message.environment as AbsolutePath

  async function attempt(session: ThoughtSession): Promise<Attempt> {
    if (!(await begun({ id: session.id, environment }))) return undefined
    const waits = await halted()
    if (waits && !signal.aborted) await withdrawn()
    // Gestoppt, bevor der Anbieter begann: Er wird gar nicht erst gerufen.
    if (signal.aborted) return { fault: 'canceled', ...(session.kind === 'resume' && { session: session.id }) }
    if (waits) return { waits: session }
    const earlier = known()?.messages.filter(({ id, reply }) => id !== about && reply) ?? []
    const request = {
      ...{ agentId, chat, effectId, environment, session, view, message: text },
      history: session.kind === 'new' ? earlier.slice(-10).map((one) => ({ message: one.text, reply: one.reply })) : []
    }
    return runThought(thoughts, request, { runId: uuid(), now: now() }, signal)
  }

  const fresh = (): ThoughtSession => ({ kind: 'new', id: uuid() as SessionId })
  const last = known()?.session
  const session = given ?? (last?.environment === environment ? { kind: 'resume' as const, id: last.id } : fresh())
  let end = await attempt(session)
  // Die Session gibt es nicht mehr: Der Gedanke begann nie, er beginnt einmal in einer neuen.
  if (session.kind === 'resume' && end && 'fault' in end && end.fault === 'session-not-found')
    end = await attempt(fresh())
  return end && ('waits' in end ? end : { ...end, environment })
}
