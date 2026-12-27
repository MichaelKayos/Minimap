/** Der Stand, an dem ein Lauf noch auf etwas wartet oder weitergeht; der Takt fragt nur solche Läufe. */
import type { WorkflowCheckpoint, WorkflowRun } from '../../../shared/workflows/journal'

const RESTING: readonly string[] = ['paused', 'stopped', 'cancelled', 'completed']

/** Der letzte Prüfpunkt eines Laufs; `undefined`, wenn der Lauf ruht: von einem Menschen angehalten oder zu Ende. */
export function openPoint({ checkpoints }: Pick<WorkflowRun, 'checkpoints'>): WorkflowCheckpoint | undefined {
  const last = checkpoints.at(-1)
  return last && !RESTING.includes(last.state.status) ? last : undefined
}
