/** Anfragen des Bereichs Git. */
import { git } from '../../../shared/contract/git'
import type { BranchWatch, GitCheckoutWatch, SetupApprovals, Worktrees } from '../../git'
import type { GitCli } from '../../ports/git-cli'
import type { GitFiles } from '../../ports/git-files'
import type { ShellHost } from '../../ports/host-shell'
import type { WindowRegistry } from '../../ports/window-registry'
import type { AppRouter } from '../sender'
import type { Disposable } from '../../ports/disposable'
import type { SessionId } from '../../../shared/brands'
import type { ScopeOf } from '../../page/window-scope'
import { stopIfFree, type StopDependencies } from '../../quit'
import type { Sessions } from '../../sessions'
import type { Terminals } from '../../terminal'

/** Was die Anfragen zu den Worktrees brauchen (worktree-management/08, 09, 11, 17, 18). */
interface WorktreeRouteParts {
  worktrees: Pick<
    Worktrees,
    | 'show'
    | 'rootsOf'
    | 'details'
    | 'fileIn'
    | 'cleanUpPreview'
    | 'cleanUp'
    | 'removeWorktree'
    | 'deleteKeptBranch'
    | 'discardIncomplete'
    | 'removeEntriesPreview'
    | 'removeEntries'
  >
  shell: Pick<ShellHost, 'openPath'>
  sessions: Pick<Sessions, 'environmentSessions'>
  terminals: Pick<Terminals, 'isStartingIn' | 'isResuming' | 'shellFolders'>
  /** Das Beenden einer Session, wie „Beenden“ es nutzt: Aufräumen beendet damit freie Sessions (Q38). */
  stop: StopDependencies
  /** Die Zustimmungen zur Vorbereitung je Ordner (Q34), zum Sehen und Entziehen (worktree-management/19). */
  approvals: Pick<SetupApprovals, 'commandsOf' | 'revoke'>
}

export function routeGit(
  router: AppRouter,
  gitFiles: GitFiles,
  gitCli: GitCli,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  branches: BranchWatch,
  checkouts: GitCheckoutWatch,
  { worktrees, shell, sessions, terminals, stop, approvals }: WorktreeRouteParts
): Disposable {
  // Was einen Worktree hält und wie Minimap eine freie Session darin beendet (worktree-management/18).
  const activity = { sessions, terminals, end: (sessionId: SessionId) => stopIfFree(stop, sessionId) }
  return router.area(git, {
    watchBranch: (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) branches.showGitBranch(environment.path, sender, scopeOf, gitFiles)
    },
    watchCheckout: (_input, sender) => {
      const environment = registry.environmentOf(sender)
      if (environment) checkouts.showGitCheckout(environment.path, sender, scopeOf, { cli: gitCli, files: gitFiles })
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
    worktreeDetails: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.details(environment.path, path) : { ok: false, reason: 'unknown' }
    },
    // Nur eine Datei in einem Worktree, den das Fenster kennt, die kein Programm startet; welcher Pfad, bestimmt der Hauptprozess.
    openWorktreeFile: async ({ path, file }, sender) => {
      const environment = registry.environmentOf(sender)
      const target = environment && (await worktrees.fileIn(environment.path, path, file))
      if (!target) return { ok: false, reason: 'unknown' }
      return (await shell.openPath(target)) === null ? { ok: true } : { ok: false, reason: 'failed' }
    },
    cleanUpPreview: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.cleanUpPreview(environment.path, path) : { ok: false, reason: 'unknown' }
    },
    cleanUp: async ({ path, end }, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'unknown' }
      return worktrees.cleanUp(environment.path, path, activity, end)
    },
    removeWorktree: async ({ path, end }, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'unknown' }
      return worktrees.removeWorktree(environment.path, path, activity, end)
    },
    deleteKeptBranch: async ({ branch }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.deleteKeptBranch(environment.path, branch) : { ok: false, reason: 'unknown' }
    },
    discardIncomplete: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.discardIncomplete(environment.path, path) : { ok: false, reason: 'unknown' }
    },
    removeEntriesPreview: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.removeEntriesPreview(environment.path) : { ok: false, reason: 'unknown' }
    },
    setupApproval: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      const commands = environment && approvals.commandsOf(environment.path)
      return commands ? { commands } : {}
    },
    revokeSetupApproval: async (_input, sender) => {
      const environment = registry.environmentOf(sender)
      return { ok: environment ? approvals.revoke(environment.path) : false }
    },
    removeEntries: async ({ paths }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.removeEntries(environment.path, paths) : { ok: false, reason: 'unknown' }
    }
  })
}
