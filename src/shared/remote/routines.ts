import * as v from 'valibot'
import { capabilityProfileSchema } from '../agent-provider'
import { profileIdSchema, profileProviders } from '../agent-profiles/model'

const uuid = v.pipe(v.string(), v.uuid())
const required = (max: number) => v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(max))
const routineEvents = ['ticket.created', 'feature.completed', 'epic.completed'] as const
export const routineTriggers = ['manual', 'daily', ...routineEvents] as const
export const routineProviders = profileProviders.filter((id) => id !== 'mailbox')
const provider = v.picklist(routineProviders)
export type RoutineProvider = v.InferOutput<typeof provider>
const routineConfig = v.strictObject({
  name: required(80),
  prompt: required(4000),
  input: v.pipe(v.string(), v.maxLength(2000)),
  // Bestehende Routinen liefen ausschließlich mit Claude.
  provider: v.optional(provider),
  model: v.optional(v.pipe(v.string(), v.regex(/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,199}$/))),
  // Beim Speichern sichtbare Rechte. Ältere Routinen dürfen dadurch keine zusätzlichen Rechte erhalten.
  capabilityProfile: v.optional(capabilityProfileSchema),
  agent: v.union([v.literal(''), profileIdSchema]),
  trigger: v.picklist(routineTriggers),
  time: v.pipe(v.string(), v.regex(/^([01]\d|2[0-3]):[0-5]\d$/)),
  enabled: v.boolean()
})
export type RoutineConfig = v.InferOutput<typeof routineConfig>
const routineRun = v.object({
  id: uuid,
  started: v.number(),
  revision: v.number(),
  provider: v.optional(provider),
  agent: routineConfig.entries.agent,
  capabilityProfile: routineConfig.entries.capabilityProfile,
  ended: v.optional(v.number()),
  source: v.picklist(routineTriggers),
  status: v.picklist([
    'running',
    'done',
    'failed',
    'interrupted',
    'blocked',
    'folder-busy',
    'storage',
    'start-storage'
  ]),
  result: v.optional(v.pipe(v.string(), v.maxLength(16000)))
})
export type RoutineRun = v.InferOutput<typeof routineRun>
export const routineRow = v.object({
  id: uuid,
  revision: v.number(),
  config: routineConfig,
  runs: v.array(routineRun),
  needsBinding: v.optional(v.boolean()),
  suppressedAt: v.optional(v.number())
})
export type RoutineRow = v.InferOutput<typeof routineRow>
const target = { id: uuid, revision: v.number() }
const routineAction = v.variant('kind', [
  v.strictObject({ kind: v.literal('list') }),
  v.strictObject({ kind: v.literal('stop'), ...target, run: uuid }),
  v.strictObject({ kind: v.literal('save'), previous: v.optional(v.object(target)), config: routineConfig }),
  v.strictObject({ kind: v.picklist(['remove', 'run', 'toggle']), ...target })
])
export const routineOrder = v.strictObject({ project: uuid, request: v.optional(uuid), action: routineAction })
export type RoutineOrder = v.InferOutput<typeof routineOrder>
export const routineReply = v.union([
  v.object({ rows: v.array(routineRow), providers: v.optional(v.array(provider)) }),
  v.object({ reason: v.picklist(['unavailable', 'model', 'rebind', 'conflict', 'invalid', 'storage', 'limit']) })
])
export type RoutineReply = v.InferOutput<typeof routineReply>
