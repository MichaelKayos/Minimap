import type { Refused } from '../file-problem'
import * as v from 'valibot'
import { inboxIdSchema } from './model'
import { profileIdSchema, agentProfileSchema } from '../agent-profiles/model'

const digest = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const token = v.optional(digest)
const path = v.pipe(v.string(), v.nonEmpty(), v.maxLength(1024))
export const exchangeKinds = ['markdown', 'folder', 'import', 'share', 'activate'] as const
export const exchangeCommand = v.variant('kind', [
  v.strictObject({ kind: v.literal('templates') }),
  v.strictObject({ kind: v.picklist(['markdown', 'folder']), threadId: inboxIdSchema, path, token }),
  v.strictObject({ kind: v.literal('import'), path, token }),
  v.strictObject({ kind: v.picklist(['share', 'activate']), id: profileIdSchema, token })
])
const name = agentProfileSchema.entries.name
export const globalTemplate = v.strictObject({
  id: profileIdSchema,
  name,
  provider: agentProfileSchema.entries.provider,
  body: agentProfileSchema.entries.body,
  description: agentProfileSchema.entries.description,
  capabilities: agentProfileSchema.entries.capabilities
})
const exchangeReason = v.picklist(['outside', 'invalid', 'exists', 'stale', 'too-large', 'unavailable', 'failed'])
export const exchangeResult = v.union([
  v.strictObject({ state: v.literal('templates'), items: v.array(v.strictObject({ id: profileIdSchema, name })) }),
  v.strictObject({
    state: v.literal('preview'),
    title: name,
    messages: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    conflict: v.boolean(),
    token: digest,
    role: v.optional(agentProfileSchema.entries.body)
  }),
  v.strictObject({ state: v.literal('done'), id: v.string() }),
  v.strictObject({
    reason: exchangeReason
  })
])
export type ExchangeCommand = v.InferOutput<typeof exchangeCommand>
export type ExchangeResult =
  | Extract<v.InferOutput<typeof exchangeResult>, { state: string }>
  | Refused<v.InferOutput<typeof exchangeReason>>
export type ExchangeAction = Exclude<ExchangeCommand, { kind: 'templates' }>
export type GlobalTemplate = v.InferOutput<typeof globalTemplate>
