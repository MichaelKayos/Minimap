import * as v from 'valibot'

export const stepTypes = ['pullRequest', 'command', 'deployment', 'manual'] as const
export const stepStates = ['open', 'running', 'blocked', 'done'] as const
const short = v.pipe(v.string(), v.maxLength(500))
const long = v.pipe(v.string(), v.maxLength(30000))
const step = v.pipe(
  v.strictObject({
    id: v.pipe(v.string(), v.uuid()),
    type: v.picklist(stepTypes),
    name: short,
    reference: short,
    environment: short,
    command: long,
    details: long,
    status: v.picklist(stepStates)
  }),
  v.check((item) => !!item.name.trim() && (item.type !== 'command' || !!item.command.trim()))
)
export type RunbookStep = v.InferOutput<typeof step>

const steps = v.pipe(
  v.array(step),
  v.maxLength(500),
  v.check((rows) => new Set(rows.map((s) => s.id)).size === rows.length)
)
export const runbookDocument = v.strictObject({ version: v.literal(1), steps })
export const runbookState = { steps, version: v.pipe(v.string(), v.nonEmpty(), v.maxLength(256)) }
export const runbookReply = v.union([
  v.object(runbookState),
  v.object({ reason: v.picklist(['changed', 'invalid', 'unavailable']) })
])
export type RunbookReply = v.InferOutput<typeof runbookReply>
