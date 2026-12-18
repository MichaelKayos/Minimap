import * as v from 'valibot'
import { agentProfileSchema, profileIdSchema } from '../agent-profiles/model'
const digest = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
export const roleBaseline = v.strictObject({
  profile: agentProfileSchema,
  template: v.optional(v.string()),
  fingerprint: digest
})
const difference = v.strictObject({ before: v.optional(roleBaseline), after: roleBaseline, token: digest })
export const roleDecision = v.strictObject({ id: profileIdSchema, token: digest, includeOpen: v.literal(true) })
export const roleReport = v.union([
  v.strictObject({ value: v.array(difference) }),
  v.strictObject({ reason: v.picklist(['unavailable', 'changed']) })
])
export type RoleDifference = v.InferOutput<typeof difference>
export type RoleBaseline = v.InferOutput<typeof roleBaseline>
export type RoleReport = v.InferOutput<typeof roleReport>
export type RoleDecision = v.InferOutput<typeof roleDecision>
