/** Anfragen des Bereichs Git. */
import { git } from '../../../shared/contract/git'
import { showGitBranch } from '../../git/branch-watch'
import type { GitFiles } from '../../ports/git-files'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../page/window-scope'
import { disposeAll } from './dispose-all'

export function routeGit(router: AppRouter, gitFiles: GitFiles, registry: Pick<WindowRegistry, 'environmentOf'>): Disposable {
  return disposeAll([
    router.on(git.watchBranch, (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) showGitBranch(environment.path, sender, gitFiles)
    })
  ])
}
