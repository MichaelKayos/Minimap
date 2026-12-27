import type { BoardConfig } from '../ports/board-config'
import type { AbsolutePath } from '../../shared/brands'
import { gitFolder } from '../../shared/git/worktrees'
import type { Ticket, WorkflowConfig, WorkflowSnapshot } from '../../shared/workflow/model'
import { reviewTickets } from '../../shared/workflow/review-list'
import type { ReviewProfile } from '../ports/review-profile'
import type { EnvironmentFiles } from '../ports/environment-files'
import { workflowConfigOf } from './follow'

async function modified(files: EnvironmentFiles, root: AbsolutePath, ticket: Ticket, now: number) {
  const result = await files.stat(ticket.worktree ? gitFolder(ticket.worktree) : root, ticket.path)
  return 'reason' in result ? now : Math.min(now, result.modifiedAt ?? now)
}

/** Ein Lesefehler darf den bisherigen Beginn eines fehlenden Tickets nicht löschen. */
function endPrevious(snapshot: WorkflowSnapshot, next: Record<string, number | null>, times: Record<string, number>) {
  const known = new Set<string>(snapshot.tickets.map((ticket) => ticket.path))
  for (const path of Object.keys(next)) {
    if (known.has(path)) {
      if (times[path] === undefined) next[path] = null
    } else if (!snapshot.unreadable.length) delete next[path]
  }
}

/** null merkt, dass ein früherer Prüfdurchgang vorbei ist. Die nächste Prüfung beginnt bei der Beobachtung. */
export async function reviewTimes(
  files: EnvironmentFiles,
  data: ReviewProfile,
  root: AbsolutePath,
  snapshot: WorkflowSnapshot,
  config: WorkflowConfig,
  now: number
) {
  const read = data.times(root, snapshot.root)
  const previous = read ?? {}
  const next = { ...previous }
  const times: Record<string, number> = {}
  for (const ticket of reviewTickets(snapshot, config)) {
    const since = previous[ticket.path]
    times[ticket.path] = next[ticket.path] =
      since === undefined ? await modified(files, root, ticket, now) : (since ?? now)
  }
  endPrevious(snapshot, next, times)
  if (read && JSON.stringify(previous) !== JSON.stringify(next)) data.saveTimes(root, snapshot.root, next)
  return times
}

export function reviewClock(files: EnvironmentFiles, reviewProfile: ReviewProfile, boardConfig: BoardConfig) {
  return async (root: AbsolutePath, snapshot: WorkflowSnapshot) => {
    if (snapshot.problem) return
    const config = await workflowConfigOf({ files, boardConfig }, root)
    if (config.root !== snapshot.root) return
    return reviewTimes(files, reviewProfile, root, snapshot, config, Date.now())
  }
}
