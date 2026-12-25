/**
 * Welche Läufe nur noch auf einen Menschen warten (workflows/74). Sie arbeiten nicht und zählen darum nicht gegen
 * „Gleichzeitig“: Sonst hielte ein Befund an einem Pull Request alle übrigen auf. Am selben Pull Request bleibt es bei
 * einem schreibenden Lauf (`admission.ts`).
 *
 * Eine Bestätigung fragt Minimap schon, während die Session noch arbeitet; so lange zählt der Lauf weiter.
 */
import type { AbsolutePath } from '../../../shared/brands'
import { haltOf } from '../../../shared/workflows/halt'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import { automaticQuestion } from '../../../shared/workflows/triggers'
import { questionSession } from '../settled-sessions'
import type { FactSources } from './facts-wait'
import { awaitingWindow } from './window-wait'

/** So lange nach dem Senden darf eine Session in der Liste noch fehlen, ohne als ruhend zu gelten. */
const LISTED = 2 * 60_000

type Activity = FactSources['sessionActivity']

/**
 * Ob die Session einer Frage noch arbeitet; ohne Session arbeitet keine. Solange ihr Stand unbekannt ist, etwa nach dem
 * Start der App, zählt sie als arbeitend: Lieber wartet das nächste Ereignis, als dass zu viele zugleich laufen.
 */
async function works(
  session: ReturnType<typeof questionSession>,
  environment: AbsolutePath,
  since: number,
  activity: Activity
) {
  if (!session) return false
  const doing = await activity?.(environment, session).catch(() => undefined)
  return !doing || doing === 'working' || (doing === 'unlisted' && since < LISTED)
}

/** Ob der Lauf nur noch auf einen Menschen wartet. Ein angehaltener geht von selbst weiter und behält seinen Platz. */
export async function idle(
  run: WorkflowRun,
  environment: AbsolutePath,
  now: number,
  activity: Activity
): Promise<boolean> {
  const last = run.checkpoints.at(-1)
  if (!last) return true
  if (haltOf(run)) return false
  const { state, at } = last
  // Fehlt nur das Fenster, geht der Lauf von selbst weiter.
  if (state.status === 'running' || awaitingWindow(run).length) return false
  if (state.pending.some(({ status }) => status === 'running')) return false
  const asked = state.pending.flatMap(({ status, questionId = '' }) => (status === 'waiting' ? [questionId] : []))
  if (state.status !== 'paused' && asked.some(automaticQuestion)) return false
  for (const question of asked)
    if (await works(questionSession(question), environment, now - at, activity)) return false
  return true
}

/** Die Läufe des Workflows `id`, die auf einen Menschen warten, mit ihrer Kennung. */
export async function idleRuns(
  runs: readonly WorkflowRun[],
  id: string,
  environment: AbsolutePath,
  now: number,
  activity: Activity
): Promise<ReadonlySet<string>> {
  const found = new Set<string>()
  for (const run of runs)
    if (run.occurrence && run.definition.id === id && (await idle(run, environment, now, activity)))
      found.add(run.runId)
  return found
}
