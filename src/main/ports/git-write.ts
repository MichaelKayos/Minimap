/**
 * Die schreibenden Befehle der Git-Leiste (ADR 0022, git-integration/04), als
 * Teil des Ports `GitCli` (`git-cli.ts`). Je Befehl ein Name; die Argumente
 * baut `writeArgs` in `src/shared/git/action-args.ts`. Ein Name oder Pfad, der
 * als Option oder Muster gälte, startet kein `git`: `refused`. `repo` ist
 * immer der Hauptordner der Umgebung (I12); ob er ein Worktree ist, prüft der
 * Aufrufer. Fetch, Pull und Push stehen nicht hier: Sie laufen sichtbar in
 * node-pty (I6, `src/main/git/visible-git.ts`).
 */
import type { GitRunReason } from '../../shared/git/git-availability'
import type { OpenOperation } from '../../shared/git/git-actions'
import type { ShellResult } from '../../shared/claude/claude-cli'

/** Dieselbe Form wie `GitRun` in `git-cli.ts`; hier eigens, damit die Ports einander nicht im Kreis importieren. */
type WriteRun = ShellResult | { reason: GitRunReason }

export interface GitWriteCommands {
  interactiveRebase(repo: string, edit: import('../../shared/git/rebase-plan').RebaseEdit): Promise<WriteRun>
  applySelection(repo: string, selection: import('../../shared/git/partial-index').IndexSelection): Promise<WriteRun>
  /** Bestätigte lokale Bearbeitung mit festem Ausgangsstand (ADR 0045). */
  editRevision(repo: string, edit: import('../../shared/git/revision-edit').RevisionEdit): Promise<WriteRun>
  /** `git --literal-pathspecs add -- <dateien>`: ganze Dateien vormerken, auch eine Konfliktdatei als gelöst (I10, I23). */
  stage(repo: string, paths: readonly string[]): Promise<WriteRun>
  /** `git --literal-pathspecs restore --staged -- <dateien>`. */
  unstage(repo: string, paths: readonly string[]): Promise<WriteRun>
  /** `git switch --no-guess <branch>`: nie still einen Branch mit Upstream anlegen. */
  switchBranch(repo: string, branch: string): Promise<WriteRun>
  /** `git switch --no-track -c <branch>`. */
  createBranch(repo: string, branch: string): Promise<WriteRun>
  /** `git switch --track <remote>/<branch>`: trägt den Upstream ein (I25). */
  trackBranch(repo: string, remote: string, branch: string): Promise<WriteRun>
  /** `git branch -d -- <branch>`, mit `force` `-D` (I5, I19); nur nach Rückfrage. */
  deleteLocalBranch(repo: string, branch: string, force: boolean): Promise<WriteRun>
  /** `git --literal-pathspecs restore -- <dateien>`: verfolgte Dateien verwerfen (I5). */
  restoreFiles(repo: string, paths: readonly string[]): Promise<WriteRun>
  /** `git stash push -u [-m <nachricht>]` (I11, I15). */
  stashPush(repo: string, message?: string): Promise<WriteRun>
  /** Wendet ausschließlich das identifizierte Stash-Objekt an. */
  stashDrop(repo: string, index: number): Promise<WriteRun>
  stashApply(repo: string, hash: string): Promise<WriteRun>
  /** `git merge --abort` bzw. `git rebase --abort` (I9); nur nach Rückfrage. */
  abortOperation(repo: string, operation: OpenOperation): Promise<WriteRun>
  /** `git -c core.editor=true merge --continue` bzw. `rebase --continue` (I9): ohne Editor. */
  continueOperation(repo: string, operation: OpenOperation): Promise<WriteRun>
}
