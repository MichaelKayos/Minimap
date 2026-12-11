/**
 * Naht „Git“ (ADR 0016, 0017): die Befehle, die Minimap von `git` will, mit
 * Namen statt freiem Aufruf. Die Ausgabe kommt ungelesen; was sie bedeutet,
 * entscheidet `src/shared/git/` (`worktree-output.ts`, `git-availability.ts`,
 * `checkout-status.ts`). Umgesetzt in `adapters/git-cli/` auf der Plattform.
 *
 * Kein Commit, kein Merge, kein Push, kein Rebase, kein Schreiben der
 * Konfiguration; ein neuer Befehl braucht ein neues ADR. `repo` ist immer der
 * Hauptordner (Arbeitsordner des Aufrufs), ein Worktree nur Argument: So bleibt
 * der Arbeitsordner ein Ordner, den es gibt, auch wenn ein Worktree fehlt. Nur
 * `status` und `listIgnored` laufen im Ordner, über den sie etwas sagen (`folder`).
 * Die Ansicht eines Worktrees (worktree-management/16) liest nur: `commitLog`,
 * `changedFiles`, dazu `countCommits` in beide Richtungen und `status`. Den
 * Squash-Merge erkennen `committedPaths` (über alles, `.`) und `sameContent`
 * (worktree-management/17).
 */
import type { GitRunReason } from '../../shared/git/git-availability'
import type { ShellResult } from './claude-cli'

/** Ein Exit-Code ungleich 0 ist ein Ergebnis, kein Grund. */
export type GitRun = ShellResult | { reason: GitRunReason }

/** Ein neuer Worktree: Ordner, neuer Branch und wovon er abzweigt (Branch oder Commit). */
interface NewWorktree {
  path: string
  branch: string
  base: string
}

export interface GitCli {
  /** `git --version`. */
  version(): Promise<GitRun>
  /** `git --no-optional-locks status --porcelain=v2 --branch -z` im Ordner. */
  status(folder: string): Promise<GitRun>
  /** `git rev-parse --verify --quiet HEAD`: der Commit von `HEAD`; Exit 1 ohne Commit, 128 ohne Repo. */
  head(repo: string): Promise<GitRun>
  /** `git symbolic-ref --quiet --short HEAD`: der ausgecheckte Branch, die Basis eines neuen Worktrees; Exit 1 ohne Branch. */
  currentBranch(repo: string): Promise<GitRun>
  /** `git for-each-ref --format=%(refname) refs/heads`: die lokalen Branches, zur Wahl der Basis. */
  listBranches(repo: string): Promise<GitRun>
  /** `git worktree add --no-track --lock -b <branch> -- <path> <base>`: legt an, ohne Upstream in die Konfiguration zu schreiben, und sperrt gegen `worktree prune`. `signal` bricht ab (worktree-management/19). */
  addWorktree(repo: string, worktree: NewWorktree, signal?: AbortSignal): Promise<GitRun>
  /** `git worktree list --porcelain`. */
  listWorktrees(repo: string): Promise<GitRun>
  /**
   * `git rev-list --count <base>..<branch> --`: Commits des Branches, die der
   * Basis fehlen; mit vertauschten Namen die der Basis, die dem Branch fehlen.
   */
  countCommits(repo: string, base: string, branch: string): Promise<GitRun>
  /**
   * `git --literal-pathspecs diff --name-only -z --no-renames <base>...<branch> -- <folder>`:
   * die Pfade unter `folder` (relativ zum Repo, mit `/`), die auf dem Branch seit
   * der Abzweigung von der Basis committet sind, nur lesend (worktree-management/12).
   * `folder` gilt wörtlich, nie als Muster.
   */
  committedPaths(repo: string, base: string, branch: string, folder: string): Promise<GitRun>
  /**
   * `git log --no-color --no-show-signature -z --max-count=<MAX_DETAIL_COMMITS> --format=%H%x00%an%x00%at%x00%s <base>..<branch> --`:
   * die neuesten Commits des Branches seit der Abzweigung von der Basis, nur
   * lesend (worktree-management/16); `branch` auch ein Commit (ohne Branch).
   */
  commitLog(repo: string, base: string, branch: string): Promise<GitRun>
  /**
   * `git diff --no-color --no-ext-diff --no-textconv -z --raw --numstat -M <base>...<branch> --`:
   * die auf dem Branch seit der Abzweigung committeten Dateien mit Art und
   * Zeilen, nur lesend (worktree-management/16). Drei Punkte: gegen die
   * Abzweigung, nicht gegen den heutigen Stand der Basis.
   */
  changedFiles(repo: string, base: string, branch: string): Promise<GitRun>
  /** `git merge-base --is-ancestor -- <branch> <base>`: Exit 0, wenn die Basis den Branch enthält. */
  isMerged(repo: string, branch: string, base: string): Promise<GitRun>
  /**
   * `git --literal-pathspecs diff --quiet --no-ext-diff --no-textconv <base> <branch> -- <paths…>`:
   * Exit 0, wenn die Dateien `paths` (relativ zum Repo, wie `committedPaths` sie
   * nennt) in Basis und Branch gleich stehen, 1 bei einem Unterschied; nur
   * lesend (worktree-management/17, Squash-Merge erkennen, Q37). Ohne Pfad
   * startet kein `git`: Es verglich sonst ganze Bäume.
   */
  sameContent(repo: string, base: string, branch: string, paths: readonly string[]): Promise<GitRun>
  /** `git worktree unlock -- <path>`: vor `removeWorktree` und `pruneWorktrees` für Worktrees von Minimap. */
  unlockWorktree(repo: string, path: string): Promise<GitRun>
  /**
   * `git worktree lock -- <path>`: sperrt wieder, wenn `removeWorktree` nach dem
   * Entsperren verweigerte (worktree-management/11); so bleibt alles, wie es war.
   */
  lockWorktree(repo: string, path: string): Promise<GitRun>
  /** `git worktree remove -- <path>`, ohne `--force`: Git verweigert es bei offenen Änderungen und Sperre. */
  removeWorktree(repo: string, path: string): Promise<GitRun>
  /**
   * `git worktree remove --force -- <path>` (worktree-management/17, Q42): nur
   * für einen Worktree, den Minimap in diesem Lauf selbst halb angelegt hat und
   * dessen Branch keine eigenen Commits hat und in dem nie eine Session oder
   * Shell lief (`discardIncomplete`). Sonst nie.
   */
  forceRemoveWorktree(repo: string, path: string): Promise<GitRun>
  /** `git branch -d -- <branch>`: Git löscht nur einen zusammengeführten Branch. */
  deleteBranch(repo: string, branch: string): Promise<GitRun>
  /**
   * `git branch -D -- <branch>` (worktree-management/17, 19, Q40, Q42): nur nach
   * `forceRemoveWorktree` für den Branch des halben Worktrees und nach
   * abgebrochenem Anlegen für den eben angelegten Branch ohne Commits. Sonst nie;
   * nach einem Squash-Merge `deleteBranchAt`.
   */
  forceDeleteBranch(repo: string, branch: string): Promise<GitRun>
  /**
   * `git update-ref --no-deref -d -- refs/heads/<branch> <tip>` (worktree-management/17,
   * Q37): löscht den Branch nur, wenn er noch auf `tip` steht, atomar in Git.
   * Für das Aufräumen nach einem Squash-Merge statt `branch -D`: Ein Commit, der
   * nach dem frischen Vergleich dazukam, bleibt. Anders als `branch` prüft es
   * nicht, ob der Branch ausgecheckt ist; das prüft der Aufrufer frisch vorher
   * (`deleteSquashedBranch`). `tip` nur als voller Hash.
   */
  deleteBranchAt(repo: string, branch: string, tip: string): Promise<GitRun>
  /** `git worktree prune`: entfernt alle verwaisten, nicht gesperrten Einträge des Repos. */
  pruneWorktrees(repo: string): Promise<GitRun>
  /**
   * `git ls-files --others --ignored --exclude-standard --directory --no-empty-directory -z`
   * im Ordner `folder`, nur lesend: die ignorierten Dateien, ganz ignorierte Ordner
   * als `name/`. Im Hauptordner für `.worktreeinclude` (worktree-management/06),
   * im Worktree für die Rückfrage beim Aufräumen (worktree-management/11); wie
   * `status` eine Ausnahme von „`repo` ist der Hauptordner“.
   */
  listIgnored(folder: string): Promise<GitRun>
}
