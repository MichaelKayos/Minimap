/** Anfragen des Bereichs Git. */
import { git } from '../../../shared/contract/git'
import type { BranchWatch } from '../../git'
import type { GitFiles } from '../../ports/git-files'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf } from '../../page/window-scope'

export function routeGit(
  router: AppRouter,
  gitFiles: GitFiles,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  branches: BranchWatch
): Disposable {
  return router.area(git, {
    watchBranch: (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) branches.showGitBranch(environment.path, sender, scopeOf, gitFiles)
    }
  })
}
