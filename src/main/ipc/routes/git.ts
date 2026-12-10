/** Anfragen des Bereichs Git. */
import { git } from '../../../shared/contract/git'
import { showGitBranch, showGitCheckout, type Worktrees } from '../../git'
import type { GitCli } from '../../ports/git-cli'
import type { GitFiles } from '../../ports/git-files'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { ScopeOf } from '../../page/window-scope'

export function routeGit(
  router: AppRouter,
  gitFiles: GitFiles,
  gitCli: GitCli,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  worktrees: Pick<Worktrees, 'show'>
): Disposable {
  return router.area(git, {
    watchBranch: (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) showGitBranch(environment.path, sender, scopeOf, gitFiles)
    },
    watchCheckout: (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) showGitCheckout(environment.path, sender, scopeOf, { cli: gitCli, files: gitFiles })
    },
    watchWorktrees: (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) worktrees.show(environment.path, sender, scopeOf)
    }
  })
}
