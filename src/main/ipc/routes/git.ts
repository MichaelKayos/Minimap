/** Anfragen des Bereichs Git. */
import { git } from '../../../shared/contract/git'
import {
  fileReviews,
  readMarkdownHead,
  createPrepareAgain,
  type BranchWatch,
  type GitCheckoutWatch,
  type SetupApprovals,
  type WorktreePreparation,
  type Worktrees
} from '../../git'
import type { PathPlatform } from '../../../shared/path-containment'
import { publish } from '../../page/publish'
import { startCancels } from './start-cancels'
import type { AppData } from '../../ports/app-data'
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
import type { PreviewWatch } from '../../explorer'
import { gitFolder } from '../../../shared/git/worktrees'

/** Was die Anfragen zu den Worktrees brauchen (worktree-management/08, 09, 11, 17, 18). */
export interface WorktreeRouteParts {
  appData: AppData
  setupAllowed?: (root: string, folder: string, providerId?: string) => boolean
  worktrees: Pick<
    Worktrees,
    | 'show'
    | 'announceNextLook'
    | 'rootsOf'
    | 'details'
    | 'commitContent'
    | 'diff'
    | 'reviewDiff'
    | 'reviewText'
    | 'fileIn'
    | 'fileForPreview'
    | 'cleanUpPreview'
    | 'cleanUp'
    | 'removeWorktree'
    | 'deleteKeptBranch'
    | 'discardIncomplete'
    | 'removeEntriesPreview'
    | 'removeEntries'
    | 'isPrepared'
    | 'markPrepared'
    | 'agentWorktreeOf'
  > &
    Pick<WorktreePreparation, 'prepare'>
  /** Für „Vorbereiten“ (worktree-management/20): Schlüssel der Ordner. */
  platform: PathPlatform
  shell: Pick<ShellHost, 'openPath'>
  sessions: Pick<Sessions, 'environmentSessions'>
  terminals: Pick<Terminals, 'isStartingIn' | 'isResuming' | 'shellFolders'>
  /** Das Beenden einer Session, wie „Beenden“ es nutzt: Aufräumen beendet damit freie Sessions (Q38). */
  stop: StopDependencies
  /** Die Zustimmungen zur Vorbereitung je Ordner (Q34), zum Sehen und Entziehen (worktree-management/19). */
  approvals: Pick<SetupApprovals, 'commandsOf' | 'revoke'>
  /** Die Vorschau je Fenster: eine Datei eines Worktrees neben dem Ordner nur lesend (worktree-management/16). */
  previews: Pick<PreviewWatch, 'showPreview' | 'begin'>
}

export function routeGit(
  router: AppRouter,
  gitFiles: GitFiles,
  gitCli: GitCli,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  scopeOf: ScopeOf,
  branches: BranchWatch,
  checkouts: GitCheckoutWatch,
  {
    appData,
    worktrees,
    platform,
    shell,
    sessions,
    terminals,
    stop,
    approvals,
    previews,
    setupAllowed
  }: WorktreeRouteParts
): Disposable {
  // Was einen Worktree hält und wie Minimap eine freie Session darin beendet (worktree-management/18).
  const activity = { sessions, terminals, end: (sessionId: SessionId) => stopIfFree(stop, sessionId) }
  // „Vorbereiten“ (worktree-management/20) mit „Abbrechen“ je Fenster und `requestId`.
  const prepareAgain = createPrepareAgain({
    worktrees,
    prepare: (...args) => worktrees.prepare(...args),
    files: gitFiles,
    platform
  })
  const preparations = startCancels()
  // Aufräumen, Entfernen und Verwerfen warten auch auf eine laufende Vorbereitung, wie auf einen Start.
  const held = {
    ...activity,
    terminals: {
      ...terminals,
      isStartingIn: (folder: string) => terminals.isStartingIn(folder) || prepareAgain.isPreparing(folder)
    }
  }
  const reviews = fileReviews(appData)
  return router.area(git, {
    fileReview: (scope, sender) => {
      const root = registry.environmentOf(sender)?.path
      return root ? reviews.read(root, scope) : null
    },
    saveFileReview: (change, sender) => {
      const root = registry.environmentOf(sender)?.path
      return !!root && reviews.save(root, change)
    },
    markdownHead: (path, sender) => {
      const root = registry.environmentOf(sender)?.path
      return root ? readMarkdownHead(gitFiles, gitCli, root, path) : { reason: 'noRepository' as const }
    },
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
    worktreeText: async (input, sender) => {
      const root = registry.environmentOf(sender)?.path
      return root ? worktrees.reviewText(root, input) : { reason: 'unknown-worktree' as const }
    },
    reviewDiff: async (input, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.reviewDiff(environment.path, input) : { reason: 'unknown-worktree' as const }
    },
    worktreeDetails: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.details(environment.path, path) : { ok: false, reason: 'unknown' }
    },
    worktreeCommit: async ({ worktree, hash }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.commitContent(environment.path, worktree, hash) : { ok: false, reason: 'unknown' }
    },
    worktreeDiff: async (target, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'unknown' }
      // Ihr Inhalt ändert sich, ohne dass die Listen der Beobachter es zeigen. Vor dem Lesen, damit keine Änderung dazwischenfällt.
      if (target.comparison.kind === 'uncommitted')
        (target.worktree === null ? checkouts : worktrees).announceNextLook(sender, scopeOf)
      return worktrees.diff(environment.path, target)
    },
    // Nur eine Datei in einem Worktree, den das Fenster kennt, die kein Programm startet; welcher Pfad, bestimmt der Hauptprozess.
    openWorktreeFile: async ({ path, file }, sender) => {
      const environment = registry.environmentOf(sender)
      const target = environment && (await worktrees.fileIn(environment.path, path, file))
      if (!target) return { ok: false, reason: 'unknown' }
      return (await shell.openPath(target)) === null ? { ok: true } : { ok: false, reason: 'failed' }
    },
    // Nur lesend in der Vorschau, auch Programmcode; welche Datei, bestimmt der Hauptprozess (worktree-management/16).
    // Meldet das Feld während des Suchens anderes, startet kein Wächter mehr (`begin`).
    showWorktreeFile: async ({ slot, path, file }, sender) => {
      const environment = registry.environmentOf(sender)
      const current = previews.begin(sender, slot)
      const target = environment && (await worktrees.fileForPreview(environment.path, path, file))
      if (!current()) return { kind: 'stale' as const }
      if (!target) return { kind: 'unknown' as const }
      previews.showPreview(gitFolder(path), slot, file, sender)
      return { kind: 'shown' as const }
    },
    cleanUpPreview: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.cleanUpPreview(environment.path, path) : { ok: false, reason: 'unknown' }
    },
    cleanUp: async ({ path, end }, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'unknown' }
      return worktrees.cleanUp(environment.path, path, held, end)
    },
    removeWorktree: async ({ path, end }, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'unknown' }
      return worktrees.removeWorktree(environment.path, path, held, end)
    },
    deleteKeptBranch: async ({ branch }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.deleteKeptBranch(environment.path, branch) : { ok: false, reason: 'unknown' }
    },
    discardIncomplete: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.discardIncomplete(environment.path, path, held) : { ok: false, reason: 'unknown' }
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
    prepareWorktree: async ({ path, requestId, approved, chat }, sender) => {
      const environment = registry.environmentOf(sender)
      if (!environment) return { ok: false, reason: 'unknown' }
      const permitted = (folder: string) =>
        !sender.isDestroyed() &&
        registry.environmentOf(sender)?.path === environment.path &&
        folder === path &&
        (setupAllowed?.(environment.path, folder, chat?.providerId) ?? !chat)
      if (!permitted(path)) return { ok: false, reason: 'denied' }
      const running = preparations.begin(sender, requestId)
      try {
        return await prepareAgain.run(environment.path, path, activity, {
          phase: (phase) => publish(sender, git.preparation, { requestId, phase }),
          approved,
          branch: chat?.branch,
          permitted,
          signal: running.signal
        })
      } finally {
        running.end()
      }
    },
    cancelPreparation: async ({ requestId }, sender) => preparations.cancel(sender, requestId),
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
