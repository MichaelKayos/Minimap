import * as v from 'valibot'

export const prModes = ['manual', 'assisted', 'automatic', 'review'] as const
export const prSteps = ['draft', 'description', 'request', 'agentReview'] as const
export const scopes = ['project', 'context', 'pr'] as const
export const prOptionsSchema = v.object({
  mode: v.picklist(prModes),
  parallel: v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(4)),
  startMinutes: v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(120)),
  draft: v.boolean(),
  description: v.boolean(),
  request: v.boolean(),
  agentReview: v.boolean()
})
export type PrOptions = v.InferOutput<typeof prOptionsSchema>
export const prDefaults: PrOptions = {
  mode: 'assisted',
  parallel: 4,
  startMinutes: 15,
  draft: false,
  description: false,
  request: false,
  agentReview: false
}

const revision = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const id = v.pipe(v.string(), v.nonEmpty(), v.maxLength(512))
export const prOptionRequest = v.object({
  id,
  scope: v.picklist(scopes),
  revision,
  contextId: v.nullable(id),
  options: v.nullable(prOptionsSchema)
})
export type PrOptionRequest = v.InferOutput<typeof prOptionRequest>
const prOptionView = v.object({
  revision,
  contextId: v.nullable(id),
  project: prOptionsSchema,
  context: v.nullable(prOptionsSchema),
  pr: v.nullable(prOptionsSchema)
})
export type PrOptionView = v.InferOutput<typeof prOptionView>
export const prOptionResult = v.union([
  v.object({ value: prOptionView }),
  v.object({ reason: v.picklist(['unavailable', 'stale']) })
])
export type PrOptionReply = v.InferOutput<typeof prOptionResult>

/** Lokale Überschreibungen dürfen das übergeordnete Ressourcenbudget nur einschränken. */
export function effectiveOptions(view: PrOptionView): PrOptions {
  const policy = view.pr ?? view.context ?? view.project
  const sets = [view.project, view.context ?? view.project, policy]
  return {
    ...policy,
    parallel: Math.min(...sets.map((p) => p.parallel)),
    startMinutes: Math.min(...sets.map((p) => p.startMinutes))
  }
}
