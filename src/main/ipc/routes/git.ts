/** Anfragen des Bereichs Git. */
import { git } from '../../../shared/contract/git'
import { showGitBranch, showGitCheckout, type Worktrees } from '../../git'
import type { GitCli } from '../../ports/git-cli'
import type { GitFiles } from '../../ports/git-files'
import type { ShellHost } from '../../ports/host-shell'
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
  worktrees: Pick<Worktrees, 'show' | 'rootsOf'>,
  shell: Pick<ShellHost, 'openPath'>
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
    },
    // Nur der Hauptordner und die Worktrees, die das Fenster kennt: kein beliebiger Pfad aus der Seite.
    openFolder: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment || (path !== environment.path && !worktrees.rootsOf(environment.path).includes(path)))
        return { ok: false, reason: 'unknown' }
      return (await shell.openPath(path)) === null ? { ok: true } : { ok: false, reason: 'failed' }
    }
  })
}
