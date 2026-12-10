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
import type { Sessions } from '../../sessions'
import type { Terminals } from '../../terminal'

export function routeGit(
  router: AppRouter,
  gitFiles: GitFiles,
  gitCli: GitCli,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  worktrees: Pick<
    Worktrees,
    'show' | 'rootsOf' | 'cleanUpPreview' | 'cleanUp' | 'removeEntriesPreview' | 'removeEntries'
  >,
  shell: Pick<ShellHost, 'openPath'>,
  sessions: Pick<Sessions, 'environmentSessions'>,
  terminals: Pick<Terminals, 'isStartingIn' | 'isResuming'>
): Disposable {
  /**
   * Läuft gerade eine Session im Worktree? Frisch gelesen, kurz vor dem
   * Aufräumen (Q17); auch eine, die dort gerade startet oder fortgesetzt wird.
   */
  const runningIn = (environmentPath: string) => async (path: string) =>
    terminals.isStartingIn(path) ||
    (await sessions.environmentSessions(environmentPath, { fresh: true })).some(
      (session) => session.worktree === path && (session.location !== 'nowhere' || terminals.isResuming(session.id))
    )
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
    },
    cleanUpPreview: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.cleanUpPreview(environment.path, path) : { ok: false, reason: 'unknown' }
    },
    cleanUp: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'unknown' }
      return worktrees.cleanUp(environment.path, path, runningIn(environment.path))
    },
    removeEntriesPreview: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.removeEntriesPreview(environment.path) : { ok: false, reason: 'unknown' }
    },
    removeEntries: async ({ paths }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.removeEntries(environment.path, paths) : { ok: false, reason: 'unknown' }
    }
  })
}
