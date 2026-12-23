import type { GitCli } from './git-cli'
import type { GitFiles, PreparationFiles, WorktreeFiles } from './git-files'
import type { SetupShell } from './setup-shell'

/** Die rohen Ports, aus denen der Port `Git` entsteht; `AppParts` nennt sie mit diesen Typen. */
export interface GitAdapters {
  gitCli: GitCli
  gitFiles: GitFiles & WorktreeFiles & PreparationFiles
  setupShell: SetupShell
}
