/** Anfragen des Bereichs Git. */
import { git } from '../../../shared/contract/git'
import { showGitBranch } from '../../git/branch-watch'
import { environmentOf } from '../../windows'
import type { AppRouter } from '../sender'
import type { Disposable } from '../window-scope'
import { disposeAll } from './dispose-all'

export function routeGit(router: AppRouter): Disposable {
  return disposeAll([
    router.on(git.watchBranch, (_input, sender) => {
      const environment = environmentOf(sender)
      if (environment) showGitBranch(environment.path, sender)
    })
  ])
}
