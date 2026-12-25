import * as v from 'valibot'
import {
  nativeSessionId as sessionId,
  accountId,
  identifier,
  providerId,
  sequence,
  nativeReason
} from './native-values'
import { branchName } from './native-git'

const id = v.pipe(v.string(), v.uuid())
const common = { sessionId, id, revision: sequence }
export const intervals = [15, 60, 360, 1440, 10080] as const
const schedule = {
  instruction: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(2000), v.regex(/^[^\0]+$/)),
  minutes: v.picklist(intervals)
}
const repository = v.pipe(v.string(), v.regex(/^[\w.-]+\/[\w.-]+$/), v.maxLength(256))
const config = v.variant('kind', [
  v.strictObject({
    ...schedule,
    kind: v.literal('agent'),
    providerId,
    accountId,
    model: identifier,
    profile: v.literal('read-only')
  }),
  v.strictObject({ ...schedule, kind: v.literal('ci'), repository, branch: branchName, base: branchName }),
  v.strictObject({ ...schedule, kind: v.literal('tickets') })
])
export const automationCommand = v.variant('action', [
  v.strictObject({ ...common, action: v.literal('save'), config, confirmed: v.literal(true) }),
  v.strictObject({ ...common, action: v.literal('run'), confirmed: v.literal(true) }),
  v.strictObject({ ...common, action: v.picklist(['pause', 'remove']) })
])
const state = v.picklist(['running', 'waiting', 'completed', 'findings', 'pending', 'failed', 'uncertain'])
export const automationNotice = v.strictObject({
  sessionId,
  state,
  child: v.optional(sessionId),
  kind: v.picklist(['agent', 'ci', 'tickets'])
})
const outcome = v.strictObject({
  id,
  at: sequence,
  state,
  child: v.optional(sessionId),
  reason: v.optional(nativeReason),
  items: v.pipe(v.array(v.pipe(v.string(), v.maxLength(500))), v.maxLength(30)),
  partial: v.boolean()
})
export const automation = v.strictObject({
  ...common,
  config,
  enabled: v.boolean(),
  next: sequence,
  last: v.optional(outcome),
  /** Worauf eine eingeschaltete Prüfung wartet (mehrere-konten/23); nie gespeichert. */
  hold: v.optional(v.picklist(['account-off', 'project-unknown']))
})
export const automationList = v.pipe(v.array(automation), v.maxLength(100))
export type Automation = v.InferOutput<typeof automation>
export type AutomationConfig = Automation['config']
export type AutomationReport = v.InferOutput<typeof outcome>
export type AutomationCommand = v.InferOutput<typeof automationCommand>
export type AutomationNotice = v.InferOutput<typeof automationNotice>
