import type { Refused } from '../file-problem'
import * as v from 'valibot'
import { inboxIdSchema, messageSchema } from './model'
import { profileIdSchema } from '../agent-profiles/model'

const inboxRights = ['read', 'send', 'create', 'delegate', 'claim', 'activate', 'continue', 'round', 'execute'] as const
export const inboxTrust = ['approval', 'verified', 'trusted'] as const
const label = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(128))
const time = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(8640000000000000))
const rights = v.pipe(
  v.array(v.picklist(inboxRights)),
  v.maxLength(inboxRights.length),
  v.check((values) => new Set(values).size === values.length)
)
export const inboxAgentAddress = v.pipe(v.string(), v.maxLength(106), v.regex(/^agent:[a-z0-9]+(?:-[a-z0-9]+)*$/))
export const registrationSchema = v.strictObject({
  actor: inboxAgentAddress,
  capabilities: v.optional(v.pipe(v.array(profileIdSchema), v.maxLength(50))),
  name: label,
  rights,
  targets: v.pipe(
    v.array(messageSchema.entries.from),
    v.maxLength(100),
    v.check((values) => new Set(values).size === values.length)
  ),
  until: v.optional(time)
})
const desired = v.strictObject({ ...registrationSchema.entries, provider: label, role: label })
export const accessGrantSchema = v.strictObject({
  generation: inboxIdSchema,
  client: label,
  state: v.picklist(['pending', 'approved', 'revoked', 'rejected', 'expired']),
  persistent: v.boolean(),
  canPersist: v.boolean(),
  requested: desired,
  previous: v.optional(desired)
})
const trust = v.picklist(inboxTrust)
const accessSnapshotSchema = v.strictObject({ grants: v.array(accessGrantSchema), trust })
export const accessDecisionSchema = v.variant('kind', [
  v.strictObject({ kind: v.literal('trust'), trust }),
  v.strictObject({ kind: v.picklist(['once', 'always']), generation: inboxIdSchema, rights: v.optional(rights) }),
  v.strictObject({ kind: v.picklist(['reject', 'revoke']), generation: inboxIdSchema })
])
const accessReason = v.picklist(['unauthorized', 'invalid_input', 'conflict', 'unavailable', 'expired', 'revoked'])
export const accessResultSchema = v.union([
  v.strictObject({ value: accessSnapshotSchema }),
  v.strictObject({
    reason: accessReason
  })
])
export type InboxRight = (typeof inboxRights)[number]
export type InboxScope = v.InferOutput<typeof registrationSchema>
export type InboxAccessDecision = v.InferOutput<typeof accessDecisionSchema>
export type InboxGrant = v.InferOutput<typeof accessGrantSchema>
export type InboxAccessSnapshot = v.InferOutput<typeof accessSnapshotSchema>
export type InboxAccessResult = { value: InboxAccessSnapshot } | Refused<v.InferOutput<typeof accessReason>>
