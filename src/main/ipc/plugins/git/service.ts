import type { WorktreeProfile } from '../../../ports/worktree-profile'
import type { BoardConfig } from '../../../ports/board-config'
/**
 * Zusammenbau des Ports `Git` (architecture/134, Plan E6): Der Einstieg `git-assembly.ts` bindet die hier
 * erzeugten Dienste an ihren Besitzer. Aus den rohen Ports `GitCli`, `GitFiles` und `SetupShell` entstehen die Worktrees der
 * Umgebungen (worktree-management/08), die Zustimmung zu Befehlen aus dem Repo (Q34), die Vorbereitung neuer
 * Worktrees (worktree-management/06) und die übrigen Gruppen des Ports. Ein schlichter Baustein, kein `provides`:
 * Terminals, Board, Bilder und Sessions brauchen die Worktrees, lange bevor `routeAll` die Erweiterungen startet.
 *
 * `git` geht an jeden Verbraucher; `internals` nur an den Haupt-Teil der Erweiterung (Git-Leiste, Routen, Wächter).
 */
import { gitFolder } from '../../../../shared/git/worktrees'
import { pathPlatformFor, type PathPlatform } from '../../../../shared/path-containment'
import type { Occupancy } from '../../../../shared/sessions/checkout-occupancy'
import {
  mainFolder,
  reachable,
  advanceOwned,
  mergedIntoHead,
  remoteClaims,
  synchronize,
  acceptedReview,
  checkoutIdOfWorktree,
  createNativeFolders,
  createPrepareAgain,
  createSetupApprovals,
  createWorktreePreparation,
  createWorktrees,
  gitInbox,
  gitWorkflow,
  readCheckout,
  readCheckoutState,
  readSettledCheckout,
  reviewHead
} from '../../../git'
import type { AbsolutePath } from '../../../../shared/brands'
import type { ReviewProfile } from '../../../ports/review-profile'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { FileWatcher } from '../../../ports/file-watcher'
import type { Git, GitWorktrees } from '../../../ports/git'
import type { GitAdapters } from '../../../ports/git-adapters'
import type { WorktreeFiles } from '../../../ports/git-files'
import type { HostPlatform } from '../../../ports/host-platform'
import type { Logger } from '../../../ports/logger'
import type { CheckoutWriter, NativeFolders } from '../../../ports/native-folders'
import { workflowConfigOf } from '../../../workflow'

interface GitServiceParts extends GitAdapters {
  protectRemoval?: ((root: string, branch: string | null, path?: string) => Promise<boolean>) | undefined
  previousWriter?: ((path: string) => Promise<boolean>) | undefined
  platform: Pick<HostPlatform, 'id'>
  files: EnvironmentFiles
  watcher: FileWatcher
  boardConfig: BoardConfig
  worktreeProfile: WorktreeProfile
  reviewProfile: ReviewProfile
  log: Logger
  /** Die Ordner der Worktrees einer Umgebung haben sich geändert. */
  rootsChanged(): void
  /** Wer in einem Ordner der Umgebung gerade arbeitet (ADR 0024); erst bei einer Anfrage gefragt. */
  occupied(root: AbsolutePath): Promise<(path: string, owner?: CheckoutWriter) => Occupancy>
}

type Occupied = GitServiceParts['occupied']

/**
 * Die Ordner einer Umgebung für Sessions ohne Terminal (ADR 0024, Gruppe `nativeFolders`): ihre Worktrees, echte
 * Pfade und wer darin arbeitet (`occupied`).
 */
export function nativeFoldersOf(
  platform: PathPlatform,
  worktrees: Pick<GitWorktrees, 'linkedFolders' | 'reserveShellFolder' | 'previousWriter'>,
  gitFiles: Pick<WorktreeFiles, 'realPath' | 'directoryId'>,
  occupied: Occupied
): NativeFolders {
  return createNativeFolders({
    platform,
    linked: worktrees.linkedFolders,
    previousWriter: worktrees.previousWriter,
    realPath: gitFiles.realPath,
    directoryId: gitFiles.directoryId,
    reserve: worktrees.reserveShellFolder,
    occupied: (root) => occupied(root)
  })
}

/** Baut den Port und was der Haupt-Teil der Erweiterung selbst braucht. Der Aufrufer ruft `dispose` beim Ende. */
export function createGit(parts: GitServiceParts) {
  const { gitCli: cli, gitFiles, setupShell, files, reviewProfile, log } = parts
  const platform = pathPlatformFor(parts.platform.id)
  const worktrees = createWorktrees({
    protectRemoval: parts.protectRemoval,
    previousWriter: parts.previousWriter,
    cli,
    files: gitFiles,
    platform,
    worktreeProfile: parts.worktreeProfile,
    log,
    rootsChanged: parts.rootsChanged,
    // Der Ort aus „Workflow konfigurieren“ (worktree-management/05): aus dem Repository oder lokal.
    locationOf: async (environmentPath) =>
      (await workflowConfigOf({ boardConfig: parts.boardConfig, files }, gitFolder(environmentPath))).worktreeLocation,
    // Der Basisordner des Boards (worktree-management/12): Dort sucht er, was im Worktree eines Features committet ist.
    rootOf: async (environmentPath) =>
      (await workflowConfigOf({ boardConfig: parts.boardConfig, files }, gitFolder(environmentPath))).root,
    // Bewegt sich ein HEAD (Commit, Merge, Branch-Wechsel), sieht er gleich nach (worktree-management/21).
    watcher: parts.watcher
  })
  // Befehle aus dem Repo erst nach Zustimmung je Ordner (Q34), gemerkt im Benutzerdatenordner;
  // „Workflow konfigurieren › Worktrees“ zeigt und entzieht sie (worktree-management/19).
  const setupApprovals = createSetupApprovals(parts.worktreeProfile, log, platform)
  // Beim Beenden bricht die Vorbereitung laufende Befehle ab.
  const preparation = createWorktreePreparation({
    cli,
    files: gitFiles,
    setup: setupShell,
    platform,
    approvals: setupApprovals
  })
  const prepareAgain = createPrepareAgain({
    worktrees,
    prepare: (...args) => preparation.prepare(...args),
    files: gitFiles,
    platform
  })
  const reviews = reviewProfile.files
  const sources = { cli, files: gitFiles }
  const { prepare, expectsSetup, needsApproval } = preparation
  const prepared = { ...worktrees, prepare, expectsSetup, needsApproval }
  const git: Git = {
    worktrees: { ...prepared, prepareAgain },
    checkout: {
      async status(start) {
        const status = await readCheckout(start, sources)
        return status ? { value: status } : { reason: 'unreadable' }
      },
      async settled(start) {
        const head = await readSettledCheckout(start, gitFiles)
        if (head === null) return { reason: 'not-a-repository' }
        return head === undefined ? { reason: 'unsettled' } : { value: head }
      },
      state: (environment, checkout) => readCheckoutState(environment, checkout, sources),
      async idOfWorktree(environment, folder) {
        const id = await checkoutIdOfWorktree(environment, folder, gitFiles)
        return id === undefined ? { reason: 'unknown-checkout' } : { value: id }
      }
    },
    review: {
      async head(environment, item) {
        const head = await reviewHead(worktrees, environment, item)
        return head ? { value: head } : { reason: 'unavailable' }
      },
      ...acceptedReview(reviews),
      read: (root, path) => worktrees.reviewRead(root, path),
      diff: (repo, input) => worktrees.reviewDiff(repo, input),
      text: (repo, input) => worktrees.reviewText(repo, input)
    },
    workflow: gitWorkflow(cli),
    nativeFolders: nativeFoldersOf(platform, worktrees, gitFiles, (root) => parts.occupied(root)),
    inbox: gitInbox(cli)
  }
  const internals = { cli, files: gitFiles, worktrees: prepared, setupApprovals, reviews }
  // Endet mit der App: die laufenden Vorbereitungen neuer Worktrees.
  const automation = {
    merged: (root: string, tip: string) => mergedIntoHead(cli, root, tip),
    advance: advanceOwned.bind(undefined, cli),
    sync: (root: string, active: () => boolean, links: Parameters<typeof remoteClaims>[4]) =>
      synchronize(cli, root, (git, path, remote, base) => remoteClaims(git, path, remote, base, links), active)
  }
  return { git, internals, automation, dispose: () => preparation.dispose() }
}

/** Was nur der Haupt-Teil der Erweiterung Git bekommt: die rohen Ports und die Worktrees mit allem, was sie können. */
export type GitInternals = ReturnType<typeof createGit>['internals']

/** Die CLI prüft den Ordner vor dem Aufbau der Wächter und ihrer Abonnements. */
export function createStartupChecks({ gitCli }: Pick<GitAdapters, 'gitCli'>, root: string) {
  return {
    mainFolder: () => mainFolder(gitCli, root),
    reachable: () => reachable(gitCli, root)
  }
}
