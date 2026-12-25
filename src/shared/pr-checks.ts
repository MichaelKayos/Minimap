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

/**
 * Ein Check, wie ihn die Plattform meldet (azure-devops/07): bei GitHub ein Check-Run oder Commit-Status, bei Azure DevOps
 * eine Policy, ein Lauf oder ein externer Status. `required` fehlt, wenn die Plattform die Pflicht nicht nennt.
 */
export const platformCheckSchema = v.object({
  name: v.string(),
  state: v.picklist(['passed', 'failed', 'running', 'cancelled', 'stale', 'skipped', 'not-applicable', 'unknown']),
  required: v.exactOptional(v.boolean())
})
export type PlatformCheck = v.InferOutput<typeof platformCheckSchema>

/** Bestanden heißt: mindestens ein Check, und alle sind bestanden. Nur was nicht anwendbar ist, zählt nicht mit. */
export function allPassed(checks: readonly PlatformCheck[]): boolean {
  const counted = checks.filter(({ state }) => state !== 'not-applicable')
  return counted.length > 0 && counted.every(({ state }) => state === 'passed')
}
