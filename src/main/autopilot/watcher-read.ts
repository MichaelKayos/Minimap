import type { AbsolutePath } from '../../shared/brands'
import { DEFAULT_REVIEW_LIMIT } from '../../shared/autopilot/config'
import { sessionPrint } from '../../shared/autopilot/session-print'
import type { AutopilotDependencies } from './watcher-dependencies'
import type { Look } from './start-selection'
import type { syncReader, syncSchedule } from './sync'
import { pendingReviews } from './owned-worktrees'

interface FolderSync {
  reader: ReturnType<typeof syncReader>
  sync: ReturnType<typeof syncSchedule>
}

async function readPlan(deps: AutopilotDependencies, root: AbsolutePath, tickets: Look['snapshot']['tickets']) {
  if (!deps.increments || !deps.store.config(root).on) return {}
  const increments = await deps.increments(root, tickets)
  if (increments) return { increments }
}

/** Der Fingerabdruck einer Lesung: die Sessions und wer auf eine Entscheidung wartet (Q94, I9). */
export const printOf = (sessions: Parameters<typeof sessionPrint>[0], deciding: readonly string[]): string =>
  `${sessionPrint(sessions)}|${deciding.join(',')}`

/** Auch die letzte Startprüfung und ein manueller Versuch sehen dieselben Ansprüche und Git-Probleme. */
export function watcherRead(
  deps: AutopilotDependencies,
  remember: (root: string, print: string | undefined) => void,
  folder: (root: string) => FolderSync | undefined
) {
  return async function look(environmentPath: AbsolutePath): Promise<Look | undefined> {
    const seenSince = deps.now()
    const sessions = await deps.sessionsOf(environmentPath)
    const deciding = (await deps.decidingSessions?.(environmentPath)) ?? []
    remember(environmentPath, printOf(sessions, deciding))
    if (!sessions) return undefined
    const workflow = await deps.workflowConfigOf(environmentPath)
    // Unmittelbar vor dem Board: Es liest die Worktrees, die es in diesem Augenblick kennt.
    const worktrees = deps.worktreesOf(environmentPath)
    if (!worktrees) return undefined
    const snapshot = await deps.boardOf(environmentPath, workflow.root)
    if (snapshot.problem) return undefined
    const plan = await readPlan(deps, environmentPath, snapshot.tickets)
    if (!plan) return
    return {
      ...plan,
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
      deciding
    }
  }
}
