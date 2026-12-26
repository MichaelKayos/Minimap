/** Was der Autopilot für übergebene Pull Requests (remote-control/24) aus Git, Dateien und Board braucht. */
import { gitFolder } from '../../shared/git/worktrees'
import { columnOf, isBuiltColumn } from '../../shared/workflow/board'
import { readTicket } from '../../shared/workflow/markdown'
import { ticketTarget } from '../../shared/workflow/board-folders'
import { relativePath } from '../../shared/workflow/paths'
import type { AbsolutePath } from '../../shared/brands'
import type { HandedPullDependencies } from '../autopilot'
import type { BoardConfig } from '../ports/board-config'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { GitWorktrees } from '../ports/git'
import type { HandedPulls } from '../ports/handed-pulls'
import { listedTickets } from '../pull-requests'
import { workflowConfigOf } from '../workflow'

interface HandedPullParts {
  boardConfig: BoardConfig
  files: EnvironmentFiles
  worktrees: Pick<GitWorktrees, 'create'>
}

export function handedPullsWith(
  pulls: HandedPulls | undefined,
  { boardConfig, files, worktrees }: HandedPullParts
): HandedPullDependencies | undefined {
  if (!pulls) return undefined
  const text = async (cwd: AbsolutePath, path: string) => {
    const entry = relativePath(path)
    const read = entry ? await files.readText(cwd, entry) : undefined
    return read && !('reason' in read) ? read : undefined
  }
  return {
    pulls,
    async worktree(root, base) {
      const short = crypto.randomUUID().slice(0, 8)
      const made = await worktrees.create(root, { kind: 'new', base, short }, undefined, 'autopilot')
      return 'reason' in made ? undefined : gitFolder(made.path)
    },
    tickets: (worktree, description) => listedTickets(description, async (path) => (await text(worktree, path))?.text),
    async ticket(root, worktree, path) {
      const config = await workflowConfigOf({ boardConfig, files }, root)
      const entry = ticketTarget(config.root, path)
      const read = entry && (await text(worktree, entry))
      const ticket = read && readTicket(entry, read.text, read.version)
      if (!ticket) return undefined
      return { ticket, built: isBuiltColumn(columnOf(ticket, config), config) }
    }
  }
}
