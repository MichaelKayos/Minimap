import { CALL_REFUSALS } from '../cli-calls/types'
import * as v from 'valibot'
import { request, schemaOf } from './define'
import type { Refused } from '../file-problem'
import { suggestionSchema } from '../workflows/assistant'
import { workflowDefinitionSchema } from '../workflows/model'

const text = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(8000))
const input = v.strictObject({
  mode: v.picklist(['draft', 'edit', 'analysis']),
  definition: workflowDefinitionSchema,
  instructions: text,
  selection: v.optional(v.pipe(text, v.maxLength(200)))
})
const success = v.union([v.object({ changes: v.array(suggestionSchema) }), v.object({ notes: v.array(text) })])
const reason = v.picklist([
  'denied',
  'auth',
  'unavailable',
  'invalid',
  ...CALL_REFUSALS,
  'sensitive',
  'cancelled',
  'failed'
])
export type AssistantRequest = v.InferOutput<typeof input>
export type AssistantResult = v.InferOutput<typeof success> | Refused<v.InferOutput<typeof reason>>
const output = schemaOf<AssistantResult>()(v.union([...success.options, v.object({ reason })]))
export const workflowAssistant = { ask: request('workflow-assistant.ask', { in: input, out: output }) }
