import type { AbsolutePath } from '../../shared/brands'
import { answerTarget, type InboxAnswer } from './delivery-turn'
import type { InboxThreadWriter } from './thread-writer'

export async function writeInboxAnswer(
  writer: InboxThreadWriter,
  root: AbsolutePath,
  { id, createdAt, sessionId, message, profile, decision }: InboxAnswer
): Promise<{ ok: true } | { reason: 'failed' | 'unauthorized' }> {
  const target = answerTarget(decision, message)
  if (!profile.allowedTargets.includes(target)) return { reason: 'unauthorized' }
  const kind = decision.kind === 'delegate' ? 'handoff' : decision.kind === 'request_human' ? 'question' : 'response'
  const result = await writer.publishMessage(root, {
    id,
    createdAt,
    sessionId,
    threadId: message.threadId,
    from: 'agent:' + profile.id,
    to: [target],
    kind,
    replyTo: message.id,
    correlationId: message.correlationId,
    references: [],
    // Nur eine ausdrückliche Übergabe kann einen weiteren Agenten aktivieren.
    expectsResponse: kind !== 'response',
    body: decision.body
  })
  if ('ok' in result) return { ok: true }
  return { reason: result.reason === 'invalid-recipients' ? 'unauthorized' : 'failed' }
}
