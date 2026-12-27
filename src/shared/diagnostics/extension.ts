import * as v from 'valibot'

export const diagnosticName = v.pipe(v.string(), v.maxLength(48), v.regex(/^[a-z][a-z0-9-]*$/))
const number = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
export const diagnosticEvent = v.variant('phase', [
  v.strictObject({ phase: v.literal('begin'), span: number, operation: diagnosticName }),
  v.strictObject({ phase: v.literal('end'), span: number, outcome: v.picklist(['ok', 'failed']) })
])
export type DiagnosticEvent = v.InferOutput<typeof diagnosticEvent>

export const extensionSample = v.strictObject({
  extension: v.pipe(v.string(), v.maxLength(80)),
  generation: number,
  operation: diagnosticName,
  traceId: v.pipe(v.string(), v.maxLength(64)),
  timestamp: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  durationMs: v.pipe(v.number(), v.minValue(0)),
  outcome: v.picklist(['ok', 'failed', 'aborted'])
})
export type ExtensionSample = v.InferOutput<typeof extensionSample>
