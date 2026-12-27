import type { AutopilotProfile } from '../ports/autopilot-profile'
import { inHalt } from '../../shared/autopilot/run-halt'
import type { AutopilotRun } from '../../shared/autopilot/runs'
import { ownsTicket } from '../../shared/git/worktree-preselect'
import { ticketLocation } from '../../shared/workflow/markdown'
import type { AbsolutePath } from '../../shared/brands'
import type { WorktreeView } from '../../shared/git/worktrees'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import type { Session } from '../../shared/session'
import { isLiveSession } from '../../shared/workflow/board'
import { ownedWorktrees } from './owned-worktrees'

/** Die Worktrees ohne die, deren Session für eine Fastlane ruht: Sie bleiben, wie sie sind (workflows/89). */
export function withoutHalted(trees: readonly WorktreeView[], runs: readonly AutopilotRun[], platform: PathPlatform) {
  const held = runs.flatMap((run) => (inHalt(run) && run.worktree ? [run.worktree] : []))
  return trees.filter(({ path }) => !held.some((folder) => sameFolder(folder, path, platform)))
}

/** Ohne passenden Eintrag können wir die Entfernung nicht im Verlauf vermerken. */
function latestRun(entries: readonly AutopilotRun[], tree: WorktreeView, platform: PathPlatform) {
  const run = entries.findLast(
    (item) => item.worktree && !item.reason && sameFolder(item.worktree, tree.path, platform)
  )
  if (!run || inHalt(run) || run.cleanedAt !== undefined || run.start < tree.since - 60000) return undefined
  const ticket = ticketLocation(run.ticket)
  return ticket && ownsTicket(tree.owner, ticket) ? run : undefined
}

/** Vor jedem Entfernen die Sessions neu lesen. Die letzte Prüfung übernimmt Git unter der Reservierung. */
export async function cleanupOwned(
  root: AbsolutePath,
  trees: readonly WorktreeView[],
  runs: AutopilotProfile['runs'],
  platform: PathPlatform,
  sessions: () => Promise<readonly Session[] | undefined>,
  clean: (tree: WorktreeView) => Promise<boolean>
) {
  for (const tree of ownedWorktrees(trees)) {
    if (tree.state?.kind !== 'merged' || tree.lockedByOther || !tree.branch) continue
    const listed = await sessions()
    if (!listed) return
    if (listed.some((s) => s.worktree && sameFolder(s.worktree, tree.path, platform) && isLiveSession(s))) continue
    const entry = latestRun(runs.runs(root), tree, platform)
    if (!entry || !(await clean(tree))) continue
    const cleanedAt = Date.now()
    runs.update(root, (entries) => {
      return entries.map((run) =>
        run.start === entry.start && run.ticket === entry.ticket && run.worktree === entry.worktree
          ? { ...run, cleanedAt }
          : run
      )
    })
  }
}
