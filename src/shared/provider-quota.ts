import * as v from 'valibot'
import { instanceId } from './sessions/provider-target'

export const quotaWindow = v.object({
  group: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(100))),
  minutes: v.pipe(v.number(), v.integer(), v.minValue(1)),
  used: v.pipe(v.number(), v.minValue(0), v.maxValue(100)),
  resetsAt: v.nullable(v.number()),
  reportedAt: v.number()
})
export type QuotaWindow = v.InferOutput<typeof quotaWindow>
export const quotaRequest = v.object({ instanceId, force: v.boolean() })
export const providerQuota = v.object({
  instanceId,
  source: v.picklist(['account', 'chat', 'unavailable']),
  windows: v.array(quotaWindow)
})
export type ProviderQuota = v.InferOutput<typeof providerQuota>
