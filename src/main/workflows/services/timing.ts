import * as v from 'valibot'
import { isRecord } from '../../../shared/util/as-object'
import { workflowCall } from '../../../shared/workflows/service'
import type { WorkflowExecution } from '../executor'

/**
 * Eine Frist, die sich um jeden Halt des Laufs verschiebt (workflows/84): `haltedFor` nennt dessen Dauer seit `since`.
 * Solange er anhält, sieht sie höchstens jede Sekunde nach. Das Ergebnis hebt die Frist auf.
 */
export function startDeadline(
  { since, ms, haltedFor }: { since: number; ms: number; haltedFor?: ((since: number) => number) | undefined },
  expire: () => void
): () => void {
  const left = () => since + ms + (haltedFor?.(since) ?? 0) - Date.now()
  let timer: NodeJS.Timeout
  const arm = (delay: number) => {
    timer = setTimeout(() => {
      if (haltedFor?.(since) && left() > 0) arm(Math.max(1000, left()))
      else expire()
    }, delay)
    timer.unref()
  }
  arm(Math.max(0, left()))
  return () => clearTimeout(timer)
}

const integer = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const minutes = v.pipe(integer, v.minValue(1), v.maxValue(Math.floor(2147483647 / 60000)))

/** Das Zeitlimit im Inspektor ist in Minuten angegeben. Eine kürzere,
 * ausdrücklich in der Aktion gesetzte Frist bleibt wirksam. Der Aufruf eines Workflows
 * wartet auf Menschen und läuft deshalb ohne gesetzte Frist unbegrenzt (workflows/66). */
export function serviceTiming(input: Pick<WorkflowExecution, 'node' | 'run'>, defaultMs: number) {
  const local = input.node.settings
  const base = input.run.definition.settings
  const timeout = local?.['timeout'] ?? base?.['timeout']
  const retries = local?.['retries'] ?? base?.['retries'] ?? 0
  if (!v.is(integer, retries)) return undefined
  const state = input.run.checkpoints.at(-1)?.state
  const remaining = state ? Math.max(0, state.limits.maxSteps - state.steps) : 0
  const attempts = Math.min(retries, remaining)
  const explicit = isRecord(local?.['action']) && local['action']['timeoutMs'] !== undefined
  if (timeout === undefined)
    return { timeoutMs: workflowCall(input.node) && !explicit ? undefined : defaultMs, retries: attempts }
  if (!v.is(minutes, timeout)) return undefined
  const ms = timeout * 60000
  return { timeoutMs: explicit ? Math.min(defaultMs, ms) : ms, retries: attempts }
}
