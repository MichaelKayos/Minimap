import * as v from 'valibot'
import { FULL_HASH } from './git/history'
const id = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const base = {
  repository: v.pipe(v.string(), v.regex(/^[\w.-]+\/[\w.-]+$/)),
  number: id,
  login: v.pipe(v.string(), v.nonEmpty()),
  head: v.pipe(v.string(), v.regex(FULL_HASH))
}
const target = { ...base, run: id, attempt: id }
export const workflowRequest = v.variant('op', [
  v.object({ ...base, op: v.literal('list') }),
  v.object({ ...target, op: v.picklist(['logs', 'rerun', 'failed']) })
])
export const workflowRun = v.object({
  id,
  name: v.nullable(v.string()),
  head_sha: v.string(),
  run_attempt: id,
  run_number: id,
  status: v.string(),
  conclusion: v.nullable(v.string()),
  event: v.string(),
  created_at: v.string()
})
export const workflowReport = v.variant('kind', [
  v.object({ kind: v.literal('runs'), runs: v.array(workflowRun), more: v.boolean() }),
  v.object({ kind: v.literal('logs'), text: v.string(), truncated: v.boolean() }),
  v.object({ kind: v.literal('queued') })
])
export type WorkflowRun = v.InferOutput<typeof workflowRun>
export type WorkflowRequest = v.InferOutput<typeof workflowRequest>
export type WorkflowReport = v.InferOutput<typeof workflowReport>
