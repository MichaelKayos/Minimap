import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { gitFolder } from '../../shared/git/worktrees'
import type { Ticket, WorkflowConfig, WorkflowSnapshot } from '../../shared/workflow/model'
import { reviewTickets } from '../../shared/workflow/review-list'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import { workflowConfigOf } from './follow'

const history = v.record(
  v.string(),
  v.nullable(v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(8640000000000000)))
)
async function modified(files: EnvironmentFiles, root: AbsolutePath, ticket: Ticket, now: number) {
  const result = await files.stat(ticket.worktree ? gitFolder(ticket.worktree) : root, ticket.path)
  return 'reason' in result ? now : Math.min(now, result.modifiedAt ?? now)
}

/** Ein Lesefehler darf den bisherigen Beginn eines fehlenden Tickets nicht löschen. */
function endPrevious(snapshot: WorkflowSnapshot, next: v.InferOutput<typeof history>, times: Record<string, number>) {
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
  data: AppData,
  root: AbsolutePath,
  snapshot: WorkflowSnapshot,
  config: WorkflowConfig,
  now: number
) {
  const key = JSON.stringify([root, snapshot.root])
  const read = data.readChecked(APP_FILES.reviewTimes)
  const saved = v.safeParse(history, read.ok ? read.value?.[key] : undefined)
  const previous: v.InferOutput<typeof history> = saved.success ? saved.output : {}
  const next = { ...previous }
  const times: Record<string, number> = {}
  for (const ticket of reviewTickets(snapshot, config)) {
    const since = previous[ticket.path]
    times[ticket.path] = next[ticket.path] =
      since === undefined ? await modified(files, root, ticket, now) : (since ?? now)
  }
  endPrevious(snapshot, next, times)
  if (read.ok && JSON.stringify(previous) !== JSON.stringify(next)) data.setKey(APP_FILES.reviewTimes, key, next)
  return times
}

export function reviewClock(files: EnvironmentFiles, appData: AppData) {
  return async (root: AbsolutePath, snapshot: WorkflowSnapshot) => {
    if (snapshot.problem) return
    const config = await workflowConfigOf({ files, appData }, root)
    if (config.root !== snapshot.root) return
    return reviewTimes(files, appData, root, snapshot, config, Date.now())
  }
}
