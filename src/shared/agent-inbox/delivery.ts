import * as v from 'valibot'
import { providerAuthStatusSchema, turnFailureReasonSchema } from '../agent-provider'
import { sessionIdSchema } from '../brands'
import { schemaOf } from '../contract/define'
import type { Refused } from '../file-problem'
import { inboxIdSchema, profileIdSchema } from './model'

const count = (min: number, max: number) => v.pipe(v.number(), v.safeInteger(), v.minValue(min), v.maxValue(max))
const timestamp = count(0, Number.MAX_SAFE_INTEGER)
const instant = count(0, 8_640_000_000_000_000)
const deliveryStatusSchema = v.picklist([
  'queued',
  'awaiting_approval',
  'running',
  'completed',
  'failed',
  'uncertain',
  'blocked',
  'canceled'
])
const deliveryReasonSchema = v.union([
  turnFailureReasonSchema,
  v.picklist([
    'manual',
    'activation-limit',
    'delegation-limit',
    'chain-timeout',
    'provider-unavailable',
    'source-changed',
    'unauthorized',
    'permission-contact-unavailable',
    'interrupted',
    'answer-unconfirmed',
    'journal-unavailable'
  ])
])

export const deliverySettingsSchema = v.object({
  paused: v.boolean(),
  activations: count(1, 100),
  delegations: count(0, 100),
  chainMinutes: count(1, 1_440),
  concurrent: count(1, 32),
  turnMinutes: count(1, 1_440)
})

export const defaultDeliverySettings: DeliverySettings = {
  paused: false,
  activations: 8,
  delegations: 4,
  chainMinutes: 30,
  concurrent: 2,
  turnMinutes: 10
}

export const deliverySchema = v.object({
  id: inboxIdSchema,
  threadId: inboxIdSchema,
  messageId: inboxIdSchema,
  recipient: profileIdSchema,
  status: deliveryStatusSchema,
  reason: v.optional(deliveryReasonSchema),
  attempt: timestamp,
  updatedAt: instant,
  sessionId: v.optional(sessionIdSchema),
  text: v.optional(v.string())
})

const deliveryChainSchema = v.object({
  correlationId: inboxIdSchema,
  activations: timestamp,
  delegations: timestamp,
  minutes: timestamp
})

export const deliveryProviderSchema = v.object({
  authStatus: providerAuthStatusSchema,
  version: v.optional(v.pipe(v.string(), v.maxLength(64)))
})

export const deliverySnapshotSchema = v.object({
  revision: timestamp,
  deliveries: v.array(deliverySchema),
  settings: deliverySettingsSchema,
  pausedThreads: v.array(inboxIdSchema),
  authStatus: providerAuthStatusSchema,
  journalAvailable: v.boolean(),
  chains: v.optional(v.array(deliveryChainSchema))
})

export const deliveryControlSchema = v.object({
  id: inboxIdSchema,
  action: v.picklist(['run', 'retry', 'stop', 'cancel'])
})
export const pauseThreadSchema = v.object({ threadId: inboxIdSchema, paused: v.boolean() })
const deliveryCommandReason = v.picklist(['missing', 'unavailable', 'invalid-transition'])
export type DeliveryCommandResult = { ok: true } | Refused<v.InferOutput<typeof deliveryCommandReason>>
export const deliveryCommandResultSchema = schemaOf<DeliveryCommandResult>()(
  v.union([v.object({ ok: v.literal(true) }), v.object({ reason: deliveryCommandReason })])
)

export type Delivery = v.InferOutput<typeof deliverySchema>
export type DeliveryStatus = Delivery['status']
export type DeliveryReason = NonNullable<Delivery['reason']>

export function isChainLimit(reason: DeliveryReason | undefined): boolean {
  return reason === 'activation-limit' || reason === 'delegation-limit' || reason === 'chain-timeout'
}

export type DeliveryChain = v.InferOutput<typeof deliveryChainSchema>
export type DeliveryProvider = v.InferOutput<typeof deliveryProviderSchema>
export type DeliverySnapshot = v.InferOutput<typeof deliverySnapshotSchema>
export type DeliverySettings = v.InferOutput<typeof deliverySettingsSchema>
export type DeliveryControl = v.InferOutput<typeof deliveryControlSchema>
