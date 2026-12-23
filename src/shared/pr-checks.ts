import * as v from 'valibot'

/** Eine Zeile je Workflow-Verweis im Ticket. Die Auswertung erteilt keine Freigabe. */
export const prCheckSchema = v.object({
  path: v.string(),
  label: v.string(),
  workflow: v.string(),
  required: v.boolean(),
  state: v.picklist(['missing', 'running', 'failed', 'cancelled', 'stale', 'passed', 'unavailable']),
  runId: v.exactOptional(v.string())
})
export type PrCheck = v.InferOutput<typeof prCheckSchema>
export function passed(checks: readonly PrCheck[]) {
  return checks.every((check) => !check.required || check.state === 'passed')
}
