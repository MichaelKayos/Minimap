/** Eingabe und Antwort von `sessions.handover`: Auftrag und gewählte Teile hinein, die erste Nachricht heraus. */
import * as v from 'valibot'
import { handoverParts } from '../sessions/session-handover'
import { MAX_PROMPT, sessionId } from './values'

export const sessionHandoverRequest = v.object({
  sessionId,
  prompt: v.pipe(v.string(), v.maxLength(MAX_PROMPT)),
  parts: handoverParts
})
export type SessionHandoverRequest = v.InferOutput<typeof sessionHandoverRequest>

export const sessionHandoverReply = v.union([
  v.object({ value: v.string() }),
  v.object({ reason: v.picklist(['empty', 'too-large', 'no-history']) })
])
export type SessionHandoverReply = v.InferOutput<typeof sessionHandoverReply>
