import type { AbsolutePath } from '../../shared/brands'
import { sameFolder, type PathPlatform } from '../../shared/path-containment'
import { createNativeFolders, type createWorktrees } from '../git'
import type { Page } from '../ports/page'
import type { WindowRegistry } from '../ports/window-registry'
import type { Sessions } from '../sessions'
import type { createTerminals } from '../terminal'
import type { AppParts } from './compose'

interface ActiveRuns {
  runningCount(root: AbsolutePath): number
  stop(root: AbsolutePath): Promise<void>
}

export async function allowClose(
  page: Page,
  windows: Pick<WindowRegistry, 'environmentOf' | 'environmentPages'>,
  native: ActiveRuns,
  shells: number,
  ask: (count: number) => Promise<boolean>
) {
  const root = windows.environmentOf(page)?.path
  const another = () =>
    windows.environmentPages().some((item) => item.page.id !== page.id && item.environment.path === root)
  const count = root && !another() ? native.runningCount(root) : 0
  if (!shells && !count) return true
  if (!(await ask(count))) return false
  if (root && count && !another()) await native.stop(root)
  return true
}

export function nativeFoldersFor(
  platform: PathPlatform,
  worktrees: ReturnType<typeof createWorktrees>,
  gitFiles: AppParts['gitFiles'],
  sessions: Sessions,
  terminals: ReturnType<typeof createTerminals>
) {
  return createNativeFolders({
    platform,
    linked: worktrees.linkedFolders,
    realPath: gitFiles.realPath,
    directoryId: gitFiles.directoryId,
    reserve: worktrees.reserveShellFolder,
    async occupied(root) {
      const active = await sessions.environmentSessions(root, { fresh: true })
      return (path) =>
        terminals.isStartingIn(path) ||
        active.some(
          (item) =>
            sameFolder(item.worktree ?? item.cwd, path, platform) &&
            (item.location !== 'nowhere' || terminals.isResuming(item.id))
        )
    }
  })
}
