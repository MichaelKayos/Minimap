import * as v from 'valibot'
import {
  nativeSessionId as sessionId,
  providerId,
  accountId,
  identifier,
  nativeReason,
  sequence
} from './native-values'

const id = v.pipe(v.string(), v.uuid())
const title = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(100))
const text = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(4096))
const answer = v.pipe(v.string(), v.maxLength(16000))
const recipient = v.variant('kind', [
  v.strictObject({ kind: v.literal('session'), sessionId }),
  v.strictObject({
    kind: v.literal('new'),
    name: title,
    providerId,
    accountId,
    folder: identifier,
    model: identifier,
    instructions: v.optional(v.pipe(v.string(), v.maxLength(1000))),
    role: v.optional(title)
  })
])
export const mailTargets = v.pipe(v.array(recipient), v.maxLength(10))
export type MailTarget = v.InferOutput<typeof recipient>
const base = { sessionId }
const job = { ...base, id }
const delivery = { ...job, messageId: id }
export const mailCommand = v.variant('kind', [
  v.strictObject({ ...job, kind: v.literal('send'), text, targets: mailTargets }),
  v.strictObject({
    ...base,
    kind: v.literal('grant'),
    targets: v.pipe(v.array(sessionId), v.maxLength(100)),
    spawn: v.boolean()
  }),
  v.strictObject({ ...base, kind: v.literal('revoke') }),
  v.strictObject({ ...delivery, kind: v.literal('cancel') }),
  v.strictObject({ ...delivery, kind: v.literal('retry') }),
  v.strictObject({ ...delivery, kind: v.literal('resume') }),
  v.strictObject({ ...job, kind: v.literal('summarize'), version: sequence })
])
export type MailCommand = v.InferOutput<typeof mailCommand>
const phase = v.picklist([
  'waiting',
  'paused',
  'starting',
  'running',
  'needs-you',
  'answered',
  'cancelled',
  'failed',
  'unclear'
])
const voice = v.strictObject({
  messageId: id,
  target: recipient,
  name: title,
  sessionId: v.optional(sessionId),
  status: phase,
  reason: v.optional(nativeReason),
  answer: v.optional(answer),
  partial: v.optional(v.boolean()),
  attempt: sequence
})
const summary = v.strictObject({
  id,
  status: phase,
  included: v.array(id),
  answer: v.optional(answer),
  reason: v.optional(nativeReason),
  partial: v.optional(v.boolean())
})
export const mailJob = v.strictObject({
  ...job,
  name: title,
  actor: v.picklist(['human', 'agent']),
  text,
  created: sequence,
  voices: v.pipe(v.array(voice), v.maxLength(10)),
  summaries: v.array(summary)
})
export type MailJob = v.InferOutput<typeof mailJob>
export type MailVoice = MailJob['voices'][number]
export type MailSummary = MailJob['summaries'][number]
export function mailTurnId(part: MailVoice | MailSummary) {
  return 'messageId' in part ? 'mail-' + part.messageId + '-' + part.attempt : 'summary-' + part.id
}
export const mailState = v.strictObject({
  jobs: v.array(mailJob),
  supported: v.boolean(),
  grant: v.optional(
    v.strictObject({
      targets: v.array(sessionId),
      spawn: v.boolean(),
      remaining: sequence,
      starts: sequence,
      expires: sequence
    })
  ),
  unavailable: v.array(sessionId)
})
export type MailState = v.InferOutput<typeof mailState>
