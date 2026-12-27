import { cwdMatches, type PathPlatform } from '../../shared/path-containment'
import { worktreesFolderName } from '../../shared/sandbox/folder-name'
import type { Inside } from './workers'

/**
 * Was allein nach dem Pfad zu einer Sandbox gehört: ihr Ordner und der ihrer Worktrees, mit allem darin. Einen Worktree,
 * den Git anderswo verzeichnet, kennt nur `insideOf` im Zusammenbau.
 */
export const insideByPath =
  (sandbox: string, platform: PathPlatform): Inside =>
  (folder) =>
    [sandbox, worktreesFolderName(sandbox)].some((one) => cwdMatches(one, folder, platform))
