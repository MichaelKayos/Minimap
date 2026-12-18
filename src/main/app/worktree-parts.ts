/**
 * Baut die Worktrees der Umgebungen (worktree-management/08), die Zustimmung
 * zu Befehlen aus dem Repo (Q34) und die Vorbereitung neuer Worktrees
 * (worktree-management/06) aus den Teilen des Zusammenbaus. Eigene Datei,
 * damit `compose.ts` nicht wächst.
 */
import { createSetupApprovals, createWorktreePreparation, createWorktrees } from '../git'
import { gitFolder } from '../../shared/git/worktrees'
import { pathPlatformFor } from '../../shared/path-containment'
import type { AppData } from '../ports/app-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FileWatcher } from '../ports/file-watcher'
import type { GitCli } from '../ports/git-cli'
import type { GitFiles, PreparationFiles, WorktreeFiles } from '../ports/git-files'
import type { HostPlatform } from '../ports/host-platform'
import type { Logger } from '../ports/logger'
import type { SetupShell } from '../ports/setup-shell'
import { workflowConfigOf } from '../workflow'

interface WorktreeParts {
  previousWriter?: ((path: string) => Promise<boolean>) | undefined
  platform: Pick<HostPlatform, 'id'>
  files: EnvironmentFiles
  watcher: FileWatcher
  gitCli: GitCli
  gitFiles: GitFiles & WorktreeFiles & PreparationFiles
  setupShell: SetupShell
  appData: AppData
  log: Logger
}

/** `rootsChanged`: Die Ordner der Worktrees einer Umgebung haben sich geändert. Die Vorbereitung baut der Aufrufer ab. */
export function worktreeParts(
  { platform, files, watcher, gitCli, gitFiles, setupShell, appData, log, previousWriter }: WorktreeParts,
  rootsChanged: () => void
) {
  const pathPlatform = pathPlatformFor(platform.id)
  const worktrees = createWorktrees({
    previousWriter,
    cli: gitCli,
    files: gitFiles,
    platform: pathPlatform,
    appData,
    log,
    rootsChanged,
    // Der Ort aus „Workflow konfigurieren“ (worktree-management/05): aus dem Repository oder lokal.
    locationOf: async (environmentPath) =>
      (await workflowConfigOf({ appData, files }, gitFolder(environmentPath))).worktreeLocation,
    // Der Basisordner des Boards (worktree-management/12): Dort sucht er, was im Worktree eines Features committet ist.
    rootOf: async (environmentPath) => (await workflowConfigOf({ appData, files }, gitFolder(environmentPath))).root,
    // Bewegt sich ein HEAD (Commit, Merge, Branch-Wechsel), sieht er gleich nach (worktree-management/21).
    watcher
  })
  // Befehle aus dem Repo erst nach Zustimmung je Ordner (Q34), gemerkt im Benutzerdatenordner;
  // „Workflow konfigurieren › Worktrees“ zeigt und entzieht sie (worktree-management/19).
  const setupApprovals = createSetupApprovals(appData, log, pathPlatform)
  // Beim Beenden bricht die Vorbereitung laufende Befehle ab.
  const preparation = createWorktreePreparation({
    cli: gitCli,
    files: gitFiles,
    setup: setupShell,
    platform: pathPlatform,
    approvals: setupApprovals
  })
  return { worktrees, setupApprovals, preparation }
}
