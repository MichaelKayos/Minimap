/**
 * Ob ein Autopilot den Pull Request eines Ereignisses selbst geöffnet hat (workflows/77): Daran startet er nicht noch
 * einmal, etwa die Retro nicht nach dem Merge ihres eigenen Entwurfs. Wer ihn mergt und wann, spielt keine Rolle.
 *
 * Erkannt wird der Branch, auf zwei Wegen: Er steht in einem Lauf dieses Workflows, oder er passt auf den Branch, den
 * der Workflow für neue Pull Requests nennt (`retro/pr-{{start.pr}}`). Der zweite gilt auch, wenn der Lauf auf einem
 * anderen Rechner war.
 */
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { PullOrigin } from '../../../shared/workflows/pull-origin'
import { openedTemplates } from '../../../shared/workflows/facts'
import { openedBranch } from './facts'

const REFERENCE = /\{\{[^{}]*\}\}/

/** Ob `branch` aus der Vorlage entstanden sein kann; eine ohne festen Text sagt nichts. */
function fits(template: string, branch: string): boolean {
  const [first = '', ...rest] = template.trim().split(REFERENCE)
  if (!rest.length) return first === branch
  if (![first, ...rest].some((part) => part) || !branch.startsWith(first)) return false
  let at = first.length
  const last = rest.pop() ?? ''
  for (const part of rest) {
    // Jeder Verweis steht für mindestens ein Zeichen.
    const found = branch.indexOf(part, at + 1)
    if (found < 0) return false
    at = found + part.length
  }
  return branch.length > at + last.length && branch.endsWith(last)
}

export function opensPull(definition: WorkflowDefinition, runs: readonly WorkflowRun[], pull: PullOrigin): boolean {
  if (openedTemplates(definition).some((template) => fits(template, pull.branch))) return true
  return runs.some(
    (run) =>
      run.definition.id === definition.id &&
      openedBranch(run.definition, run.checkpoints.at(-1)?.state.values ?? {}) === pull.branch
  )
}
