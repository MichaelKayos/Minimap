/** Anfragen des Bereichs Git; die Verwaltung der Worktrees meldet die Kern-Erweiterung Worktrees an (erweiterungen/08). */
import { git } from '../../../../../shared/contract/git'
import {
  createPrepareAgain,
  readMarkdownHead,
  type BranchWatch,
  type GitCheckoutWatch,
  type SetupApprovals,
  type WorktreePreparation,
  type Worktrees
} from '../../../../git'
import type { PathPlatform } from '../../../../../shared/path-containment'
import type { StopDependencies } from '../../../../quit'
import type { Sessions } from '../../../../sessions'
import type { Terminals } from '../../../../terminal'
import { publish } from '../../../../page/publish'
import { startCancels } from '../../../routes/start-cancels'
import { worktreeHoldChecks, type WorktreeHoldChecks } from '../../../routes/worktree-holds'
import type { ReviewProfile } from '../../../../ports/review-profile'
import type { GitCli } from '../../../../ports/git-cli'
import type { GitFiles } from '../../../../ports/git-files'
import type { ShellHost } from '../../../../ports/host-shell'
import type { WindowRegistry } from '../../../../ports/window-registry'
import type { AppRouter } from '../../../sender'
import type { Disposable } from '../../../../ports/disposable'
import type { ScopeOf } from '../../../../page/connection-scope'
import type { PreviewWatch } from '../../../../explorer'
import { gitFolder } from '../../../../../shared/git/worktrees'

/** Was die Anfragen zu den Worktrees brauchen (worktree-management/08, 09, 16, 17, 20, 30). */
export interface WorktreeRouteParts {
  reviewProfile: ReviewProfile
  setupAllowed?: (root: string, folder: string, providerId?: string) => boolean
  worktrees: Pick<
    Worktrees,
    | 'show'
    | 'announceNextLook'
    | 'rootsOf'
    | 'details'
    | 'diff'
    | 'reviewDiff'
    | 'reviewText'
    | 'fileIn'
    | 'fileForPreview'
    | 'discardIncomplete'
    | 'isPrepared'
    | 'markPrepared'
    | 'agentWorktreeOf'
  > &
    Pick<WorktreePreparation, 'prepare'>
  /** Für „Vorbereiten“ (worktree-management/20): Schlüssel der Ordner. */
  platform: PathPlatform
  sessions: Pick<Sessions, 'environmentSessions'>
  terminals: Pick<Terminals, 'isStartingIn' | 'isResuming' | 'shellFolders'>
  /** Das Beenden einer Session, wie „Beenden“ es nutzt: Verwerfen beendet damit freie Sessions (Q38). */
  stop: StopDependencies
  /**
   * „Vorbereiten“ und was Worktrees hält (`worktreeHoldChecks`), geteilt mit der Erweiterung Worktrees (erweiterungen/08):
   * Aufräumen dort wartet auf eine Vorbereitung hier. Ohne baut der Bereich sie selbst.
   */
  holds?: WorktreeHoldChecks | undefined
  shell: Pick<ShellHost, 'openPath'>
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
  { reviewProfile, worktrees, holds, shell, approvals, previews, setupAllowed, ...activityParts }: WorktreeRouteParts
): Disposable {
  const { sessions, terminals, stop, platform } = activityParts
  const { activity, prepareAgain, held } =
    holds ??
    worktreeHoldChecks({
      prepareAgain: createPrepareAgain({
        worktrees,
        prepare: (...args) => worktrees.prepare(...args),
        files: gitFiles,
        platform
      }),
      sessions,
      terminals,
      stop
    })
  const preparations = startCancels()
  const reviews = reviewProfile.files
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
    worktreeDetails: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.details(environment.path, path) : { ok: false, reason: 'unknown' }
    },
    worktreeText: async (input, sender) => {
      const root = registry.environmentOf(sender)?.path
      return root ? worktrees.reviewText(root, input) : { reason: 'unknown-worktree' as const }
    },
    reviewDiff: async (input, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.reviewDiff(environment.path, input) : { reason: 'unknown-worktree' as const }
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
    discardIncomplete: async ({ path }, sender) => {
      const environment = registry.environmentOf(sender)
      return environment ? worktrees.discardIncomplete(environment.path, path, held) : { ok: false, reason: 'unknown' }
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
        !sender.isClosed() &&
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
    }
  })
}
