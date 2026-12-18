import * as v from 'valibot'
import { isRecord } from '../../../shared/util/as-object'
import type { WorkflowExecution } from '../executor'

const integer = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const minutes = v.pipe(integer, v.minValue(1), v.maxValue(Math.floor(2147483647 / 60000)))

/** Das Zeitlimit im Inspektor ist in Minuten angegeben. Eine kürzere,
 * ausdrücklich in der Aktion gesetzte Frist bleibt wirksam. */
export function serviceTiming(input: WorkflowExecution, defaultMs: number) {
  const local = input.node.settings
  const base = input.run.definition.settings
  const timeout = local?.['timeout'] ?? base?.['timeout']
  const retries = local?.['retries'] ?? base?.['retries'] ?? 0
  if (!v.is(integer, retries)) return undefined
  const state = input.run.checkpoints.at(-1)?.state
  const remaining = state ? Math.max(0, state.limits.maxSteps - state.steps) : 0
  const attempts = Math.min(retries, remaining)
  if (timeout === undefined) return { timeoutMs: defaultMs, retries: attempts }
  if (!v.is(minutes, timeout)) return undefined
  const explicit = isRecord(local?.['action']) && local['action']['timeoutMs'] !== undefined
  const ms = timeout * 60000
  return { timeoutMs: explicit ? Math.min(defaultMs, ms) : ms, retries: attempts }
}
