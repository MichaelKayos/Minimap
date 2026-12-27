/**
 * Ob etwas in der Umgebung den Stand der Pull Requests braucht (workflows/71, ADR 0050): eine aktive Aktivierung
 * auf ihre Ereignisse oder ein Lauf, der auf eines wartet oder dessen Schritt Bedingungen am Pull Request prüft
 * (workflows/73). Ein pausierter Lauf zählt nicht. `undefined`: Die Ablage ist nicht lesbar.
 */
import type { AbsolutePath } from '../../../shared/brands'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import { createWorkflowRuns } from '../runs'
import { createActivations } from './storage'
import { listensToPulls } from '../../../shared/workflows/autopilots/list'
import { factsOf } from '../../../shared/workflows/facts'
import { carriesPull } from '../../../shared/workflows/trigger-events'
import { factTargets } from './facts'
import { checksFacts } from './facts-wait'
import { openPoint } from './open-point'
import { questionOf } from './wait'

function waitsOnPulls(run: WorkflowRun) {
  const state = openPoint(run)?.state
  if (!state) return false
  if (checksFacts(run)) return true
  return state.pending.some((item) => {
    const wait = questionOf(run, item)?.wait
    return wait?.kind === 'event' && carriesPull(wait.event)
  })
}

/** Ob ein eingeschalteter Autopilot auf Pull Requests hört; nur dann schreibt Minimap von selbst auf GitHub (ADR 0052). */
export const autopilotOnPulls = (data: WorkflowProfile, environment: AbsolutePath): boolean =>
  !!createActivations(data, environment)
    .read()
    ?.entries.some(({ status, trigger }) => status === 'active' && listensToPulls(trigger))

export function awaitsPulls(data: WorkflowProfile, environment: AbsolutePath): boolean | undefined {
  if (autopilotOnPulls(data, environment)) return true
  const activations = createActivations(data, environment).read()
  const listed = createWorkflowRuns(data, environment).list()
  if ('reason' in listed) return undefined
  if (listed.runs.some((run) => waitsOnPulls(run))) return true
  return activations ? false : undefined
}

/** Der Pull Request, dessen Bedingungen ein Lauf gerade prüft. */
function checkedPull(run: WorkflowRun): number[] {
  const last = openPoint(run)
  if (!last || !checksFacts(run)) return []
  return run.definition.nodes.flatMap(({ settings }) => {
    const facts = factsOf(settings?.['completion'])
    return (facts && factTargets(facts, last.state.values)?.pull) ?? []
  })
}

/**
 * Die Pull Requests, auf die noch etwas wartet, auch wenn sie nicht mehr offen sind (workflows/77): ein Vorkommnis nach dem
 * Merge auf die Prüfung ihrer Zuweisung, ein Lauf auf seine Bedingungen. Ohne diese Nummern läse sie niemand mehr.
 */
export function awaitedPulls(data: WorkflowProfile, environment: AbsolutePath): number[] {
  const waiting = createActivations(data, environment)
    .read()
    ?.entries.flatMap(({ status, deferred }) => (status === 'active' ? (deferred ?? []) : []))
  const merged = (waiting ?? []).flatMap(({ pull, closed }) =>
    pull?.mergedInto && !closed ? [Number(pull.number)] : []
  )
  const listed = createWorkflowRuns(data, environment).list()
  return 'reason' in listed ? merged : [...merged, ...listed.runs.flatMap(checkedPull)]
}
