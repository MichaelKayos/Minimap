/** Welche Sessions ein Halt beenden muss und was gegen ihn spricht (workflows/84); ändert nichts. */
import type { AbsolutePath } from '../../../shared/brands'
import { readFactsMarker } from '../../../shared/workflows/facts'
import type { HaltedSession } from '../../../shared/workflows/halt'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import { openCalls } from '../runs/family'
import { questionSession } from '../settled-sessions'
import type { FactSources } from '../triggers/facts-wait'
import { idle } from '../triggers/idle'
import type { HaltSessions } from '../../ports/halt-sessions'

interface World extends Pick<FactSources, 'sessionActivity'> {
  environment: AbsolutePath
  now: () => number
  sessions: Pick<HaltSessions, 'look'>
}

type Obstacle = { reason: 'taken-over' | 'unsupported' | 'unavailable' }
/** Die zu beendenden Sessions je Lauf. */
export type Survey = { sessions: Map<string, HaltedSession[]> } | Obstacle

/** Der Lauf ohne die Aufträge, die ein aufgerufener Lauf gerade ausführt: Der zählt für sich. */
function withoutCalls(run: WorkflowRun, all: WorkflowRun[]): WorkflowRun | undefined {
  const last = run.checkpoints.at(-1)
  const open = openCalls(run, all)
  if (!last || !open.size) return run
  const pending = last.state.pending.filter(({ invocationId }) => !open.has(invocationId))
  if (!pending.length) return undefined
  const status = pending.some((item) => item.status === 'running') ? 'running' : 'waiting'
  return {
    ...run,
    checkpoints: [...run.checkpoints.slice(0, -1), { ...last, state: { ...last.state, status, pending } }]
  }
}

/** Ob in der ganzen Familie nichts mehr arbeitet: Jeder Lauf wartet nur noch auf einen Menschen. */
export async function restingFamily(
  world: Omit<World, 'sessions'>,
  family: WorkflowRun[],
  all: WorkflowRun[]
): Promise<boolean> {
  for (const run of family) {
    const own = withoutCalls(run, all)
    if (own && !(await idle(own, world.environment, world.now(), world.sessionActivity))) return false
  }
  return true
}

/** Ob die Session für den Halt enden muss: `working`. Eine ruhende bleibt stehen. */
async function doingOf(
  world: World,
  questionId: string,
  sessionId: HaltedSession['sessionId']
): Promise<'working' | 'resting' | Obstacle> {
  const standing = await world.sessions.look(world.environment, sessionId).catch(() => undefined)
  if (!standing) return { reason: 'unavailable' }
  if (standing === 'taken-over' || standing === 'unsupported') return { reason: standing }
  if (standing === 'ended') return 'resting'
  // Wartet der Schritt auf einen Menschen, arbeitet sie vielleicht trotzdem noch.
  if (readFactsMarker(questionId)) return 'working'
  const doing = await world.sessionActivity?.(world.environment, sessionId).catch(() => undefined)
  // Unbekannt heißt vielleicht arbeitend: Ein Halt darf sie nicht unerwähnt weiterlaufen lassen.
  if (!doing || doing === 'unlisted') return { reason: 'unavailable' }
  return doing === 'working' ? 'working' : 'resting'
}

async function sessionsOf(world: World, run: WorkflowRun): Promise<HaltedSession[] | Obstacle> {
  const found: HaltedSession[] = []
  for (const { status, questionId, invocationId } of run.checkpoints.at(-1)?.state.pending ?? []) {
    const sessionId = status === 'waiting' && questionId ? questionSession(questionId) : undefined
    if (!questionId || !sessionId) continue
    const doing = await doingOf(world, questionId, sessionId)
    if (typeof doing === 'object') return doing
    if (doing === 'working') found.push({ sessionId, invocationId })
  }
  return found
}

export async function survey(world: World, family: WorkflowRun[]): Promise<Survey> {
  const sessions = new Map<string, HaltedSession[]>()
  for (const run of family) {
    const own = await sessionsOf(world, run)
    if ('reason' in own) return own
    sessions.set(run.runId, own)
  }
  return { sessions }
}
