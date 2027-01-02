import type { AbsolutePath } from '../../shared/brands'
import { DEFAULT_REVIEW_LIMIT } from '../../shared/autopilot/config'
import { ticketsInHalt } from '../../shared/autopilot/run-halt'
import { sessionPrint } from '../../shared/autopilot/session-print'
import type { AutopilotDependencies } from './watcher-dependencies'
import type { Look } from './start-selection'
import { questionAsks } from './ask-questions'
import type { syncReader, syncSchedule } from './sync'
import { pendingReviews } from './owned-worktrees'

interface FolderSync {
  reader: ReturnType<typeof syncReader>
  sync: ReturnType<typeof syncSchedule>
}

async function readPlan(deps: AutopilotDependencies, root: AbsolutePath, tickets: Look['snapshot']['tickets']) {
  if (!deps.increments || !deps.store.config(root).on) return {}
  const increments = await deps.increments(root, tickets)
  return increments ? { increments } : { planMissing: true as const }
}

/** Wer wartet, was nicht hinausging und welche Rückfragen gestellt sind (Q94, cli-aufrufe/53, agent-inbox/13). */
export async function waitsOf(
  deps: Pick<
    AutopilotDependencies,
    'decidingSessions' | 'unsentDecisions' | 'askedQuestions' | 'resumedSessions' | 'wakingSessions'
  >,
  root: AbsolutePath
) {
  const [deciding = [], unsent = [], asked = [], resumed = [], waking = []] = await Promise.all([
    deps.decidingSessions?.(root),
    deps.unsentDecisions?.(root),
    deps.askedQuestions?.(root),
    deps.resumedSessions?.(root),
    deps.wakingSessions?.(root)
  ])
  return { deciding, unsent, asked, resumed, waking }
}

/** Der Fingerabdruck einer Lesung: die Sessions und worauf ihre Läufe warten (Q94, I9). */
export const printOf = (
  sessions: Parameters<typeof sessionPrint>[0],
  { deciding, unsent, asked, resumed, waking }: Awaited<ReturnType<typeof waitsOf>>
): string =>
  [
    sessionPrint(sessions),
    deciding.join(','),
    unsent.map(({ id }) => id).join(','),
    asked.map(({ messageId, state }) => `${messageId}:${state}`).join(','),
    resumed.map(({ sessionId, until }) => `${sessionId}:${until}`).join(','),
    waking.join(',')
  ].join('|')

/**
 * Auch die letzte Startprüfung und ein manueller Versuch sehen dieselben Ansprüche und Git-Probleme. Ohne lesbaren
 * Inkrementplan startet nichts, es gibt keine Lesung; nur mit `without-plan` kommt sie mit `planMissing`, denn die
 * Zeitgrenze braucht ihn nicht.
 */
export function watcherRead(
  deps: AutopilotDependencies,
  remember: (root: string, print: string | undefined) => void,
  folder: (root: string) => FolderSync | undefined
) {
  const askQuestions = questionAsks(deps)
  return async function look(environmentPath: AbsolutePath, without?: 'without-plan'): Promise<Look | undefined> {
    const seenSince = deps.now()
    const sessions = await deps.sessionsOf(environmentPath)
    const before = await waitsOf(deps, environmentPath)
    remember(environmentPath, printOf(sessions, before))
    if (!sessions) return undefined
    const workflow = await deps.workflowConfigOf(environmentPath)
    // Unmittelbar vor dem Board: Es liest die Worktrees, die es in diesem Augenblick kennt.
    const worktrees = deps.worktreesOf(environmentPath)
    if (!worktrees) return undefined
    const snapshot = await deps.boardOf(environmentPath, workflow.root)
    if (snapshot.problem) return undefined
    // Erst fragen, dann lesen, wer wartet: Diese Lesung beurteilt den Lauf schon mit seiner Anmeldung.
    const reading = { workflow, sessions, seenSince, tickets: snapshot.tickets, asked: before.asked }
    const { any, asking } = await askQuestions(environmentPath, reading)
    const waits = any ? await waitsOf(deps, environmentPath) : before
    if (waits !== before) remember(environmentPath, printOf(sessions, waits))
    const plan = await readPlan(deps, environmentPath, snapshot.tickets)
    if ('planMissing' in plan && !without) return
    return {
      ...plan,
      pendingStarts: deps.pendingStarts?.(environmentPath),
      owned: await pendingReviews(
        worktrees,
        deps.store.config(environmentPath).reviewLimit ?? DEFAULT_REVIEW_LIMIT,
        deps.merged?.bind(undefined, environmentPath)
      ),
      issues: folder(environmentPath)?.reader.issues(),
      claims: folder(environmentPath)?.sync.claims(),
      seenSince,
      workflow,
      snapshot,
      worktrees,
      sessions,
      ...waits,
      asking,
      halted: ticketsInHalt(deps.runs.runs(environmentPath))
    }
  }
}
