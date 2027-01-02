import * as v from 'valibot'
import { providerAuthStatusSchema, turnFailureReasonSchema } from '../agent-provider'
import { sessionIdSchema } from '../brands'
import { isAccountHold } from '../cli-calls/types'
import { schemaOf } from '../contract/define'
import type { Refused } from '../file-problem'
import { inboxIdSchema } from './model'
import { profileIdSchema } from '../agent-profiles/model'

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
    'file-approval',
    'claimed',
    'received',
    'mailbox',
    'recipient-busy',
    'resolved',
    'repeated-task',
    'repeated-failure',
    'cycle',
    'hour-limit',
    'agent-limit',
    'queue-limit',
    'active-limit',
    'chain-ended',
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
  hourly: v.optional(count(0, 10000)),
  perAgent: v.optional(count(0, 10000)),
  queue: v.optional(count(0, 10000)),
  activeChains: v.optional(count(0, 10000)),
  paused: v.boolean(),
  activations: count(1, 100),
  delegations: count(0, 100),
  chainMinutes: count(1, 1_440),
  concurrent: count(1, 32),
  turnMinutes: count(1, 1_440),
  /** Nach so vielen Minuten hängt ein Auftrag, den niemand abholt oder freigibt (`stuck.ts`). */
  stuckMinutes: v.optional(count(1, 1_440), 15)
})

export const defaultDeliverySettings: DeliverySettings = {
  paused: false,
  activations: 8,
  delegations: 4,
  chainMinutes: 30,
  concurrent: 2,
  turnMinutes: 10,
  stuckMinutes: 15
}

export const deliverySchema = v.object({
  id: inboxIdSchema,
  threadId: inboxIdSchema,
  messageId: inboxIdSchema,
  recipient: profileIdSchema,
  status: deliveryStatusSchema,
  correlationId: v.optional(inboxIdSchema),
  origin: v.optional(v.picklist(['verified', 'approval', 'legacy'])),
  sender: v.optional(v.string()),
  resultId: v.optional(inboxIdSchema),
  startedAt: v.optional(instant),
  coordinated: v.optional(v.boolean()),
  reason: v.optional(deliveryReasonSchema),
  /** Der Auftrag, der den Empfänger belegt, zum Grund `recipient-busy`. */
  blockedBy: v.optional(v.object({ threadId: inboxIdSchema, messageId: inboxIdSchema })),
  /** Die führende Zustellung, wenn diese Nachricht in deren Turn mitlief (agent-inbox/55). */
  bundle: v.optional(inboxIdSchema),
  /** Der Auftrag hängt; nur in der Ansicht, das Journal hält es nicht fest. */
  stuck: v.optional(v.boolean()),
  attempt: timestamp,
  updatedAt: instant,
  sessionId: v.optional(sessionIdSchema),
  text: v.optional(v.string())
})

const limits = v.pick(deliverySettingsSchema, ['activations', 'delegations', 'chainMinutes', 'turnMinutes'])
export const chainIncrements = { activations: 1, delegations: 1, chainMinutes: 10, turnMinutes: 5 }
export const chainMaximum = { activations: 100, delegations: 100, chainMinutes: 1440, turnMinutes: 1440 }
export const chainRuleSchema = v.object({
  correlationId: inboxIdSchema,
  paused: v.boolean(),
  ended: v.boolean(),
  extra: v.partial(limits)
})
export type ChainRule = v.InferOutput<typeof chainRuleSchema>
export const manageChainSchema = v.variant('action', [
  v.object({ action: v.picklist(['pause', 'resume', 'end']), correlationId: inboxIdSchema }),
  v.object({
    action: v.literal('extend'),
    correlationId: inboxIdSchema,
    limit: v.keyof(limits),
    expected: count(0, 1440)
  }),
  v.object({ action: v.literal('agent'), recipient: profileIdSchema, paused: v.boolean() }),
  v.object({ action: v.literal('emergency') })
])
export type ManageChain = v.InferOutput<typeof manageChainSchema>
const deliveryChainSchema = v.object({
  correlationId: inboxIdSchema,
  activations: timestamp,
  delegations: timestamp,
  limits: v.optional(limits),
  paused: v.optional(v.boolean()),
  ended: v.optional(v.boolean()),
  minutes: timestamp
})

export const deliverySnapshotSchema = v.object({
  revision: timestamp,
  deliveries: v.array(deliverySchema),
  settings: deliverySettingsSchema,
  pausedAgents: v.optional(v.array(profileIdSchema)),
  pausedThreads: v.array(inboxIdSchema),
  authStatus: providerAuthStatusSchema,
  journalAvailable: v.boolean(),
  chains: v.optional(v.array(deliveryChainSchema)),
  /**
   * Nachrichten des Nutzers, die liegen blieben (remote-control/504): Zu ihnen entsteht von selbst kein Auftrag mehr, ein
   * Start ist aber möglich. Ob er das ist, weiß nur die Zustellung: Sie kennt Journal und Rechte.
   */
  unheard: v.optional(v.array(v.object({ messageId: inboxIdSchema, recipients: v.array(profileIdSchema) })))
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

export type UnheardMessage = NonNullable<v.InferOutput<typeof deliverySnapshotSchema>['unheard']>[number]
export type Delivery = v.InferOutput<typeof deliverySchema>
export type DeliveryStatus = Delivery['status']
export type DeliveryReason = NonNullable<Delivery['reason']>

export function isChainLimit(reason: DeliveryReason | undefined): boolean {
  return reason === 'activation-limit' || reason === 'delegation-limit' || reason === 'chain-timeout'
}

/** Der Anbieter hält die Zustellung an; sie geht weiter, sobald er bereit oder wieder angemeldet ist. */
export function isProviderStop(reason: DeliveryReason | undefined): boolean {
  return reason === 'provider-unavailable' || isAccountHold(reason)
}

export type DeliveryChain = v.InferOutput<typeof deliveryChainSchema>
export type DeliverySnapshot = v.InferOutput<typeof deliverySnapshotSchema>
export type DeliverySettings = v.InferOutput<typeof deliverySettingsSchema>
export type DeliveryControl = v.InferOutput<typeof deliveryControlSchema>
