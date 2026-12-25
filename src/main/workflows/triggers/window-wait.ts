/**
 * Ein unbeaufsichtigter Schritt braucht das Fenster der Umgebung (workflows/74): Eine Session startet nie ohne. Fehlt
 * es oder lädt es, bevor etwas gesendet ist, hält der Schritt mit dem Grund `window`; ist es wieder da, wiederholt ihn
 * der Takt. Das Journal trägt den Grund, darum gilt das auch nach einem Neustart der App.
 */
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { WindowConnection } from '../../ports/connection'
import type { createDispatch } from '../monitor/dispatch'
import type { createWorkflowRuns } from '../runs'
import { openPoint } from './open-point'

/** Ohne Angabe eines Fensters entscheidet der Besitz der Umgebung (`owns`). */
export const usable = (page: WindowConnection | undefined) => !page || !(page.isClosed() || page.isLoading())

/** Die Aufträge des Laufs, denen das Fenster fehlte, bevor etwas gesendet war; zwei Zweige können beide warten. */
export function awaitingWindow(run: Pick<WorkflowRun, 'checkpoints'>): number[] {
  const pending = openPoint(run)?.state.pending ?? []
  return pending.flatMap(({ status, invocationId }) => {
    const held = run.checkpoints.findLast((point) => point.kind === 'blocked' && point.invocationId === invocationId)
    return status === 'failed' && held?.blockedBy === 'window' ? [invocationId] : []
  })
}

export function resumeWindow(
  run: WorkflowRun,
  runs: Pick<ReturnType<typeof createWorkflowRuns>, 'apply' | 'get'>,
  accept: ReturnType<typeof createDispatch>['accept'],
  page: WindowConnection | undefined
) {
  const { runId } = run
  if (!run.unattended || !usable(page)) return
  for (const invocationId of awaitingWindow(run)) {
    // Jede Wiederholung schreibt einen Prüfpunkt; die nächste gilt ab ihm.
    const read = runs.get(runId)
    const last = 'reason' in read ? undefined : read.run.checkpoints.at(-1)
    if (!last) return
    const retry = { runId, revision: last.state.revision, invocationId, kind: 'retry', safeToRepeat: true } as const
    accept(runs.apply(retry, last.sequence), page)
  }
}
