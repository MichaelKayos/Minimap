import type { AbsolutePath } from '../../shared/brands'
import { completeHandoff } from './handoff'
import { answerTarget, type InboxAnswer } from './delivery-turn'
import type { InboxThreadWriter } from './thread-writer'

export async function writeInboxAnswer(
  writer: InboxThreadWriter,
  root: AbsolutePath,
  { id, createdAt, sessionId, message, profile, decision }: InboxAnswer,
  live?: () => Promise<boolean>
): Promise<{ ok: true } | { reason: 'failed' | 'unauthorized' }> {
  const target = answerTarget(decision, message)
  if (!profile.allowedTargets.includes(target)) return { reason: 'unauthorized' }
  const source = {
    body: decision.body,
    replyTo: message.id,
    references: decision.kind === 'delegate' ? message.references : []
  }
  const kind =
    decision.kind === 'delegate'
      ? completeHandoff(source)
        ? 'handoff'
        : 'assignment'
      : decision.kind === 'request_human'
        ? 'question'
        : 'response'
  const result = await writer.publishMessage(
    root,
    {
      id,
      createdAt,
      sessionId,
      threadId: message.threadId,
      from: 'agent:' + profile.id,
      to: [target],
      kind,
      ...source,
      correlationId: message.correlationId,
      // Nur eine ausdrückliche Weitergabe kann einen weiteren Agenten aktivieren.
      expectsResponse: decision.kind !== 'reply'
    },
    live
  )
  if ('ok' in result) return { ok: true }
  return { reason: result.reason === 'invalid-recipients' ? 'unauthorized' : 'failed' }
}
