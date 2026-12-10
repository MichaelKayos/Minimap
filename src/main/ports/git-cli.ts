/**
 * Naht „Git“ (ADR 0016, 0017): die Befehle, die Minimap von `git` will, mit
 * Namen statt freiem Aufruf. Die Ausgabe kommt ungelesen; was sie bedeutet,
 * entscheidet `src/shared/git/` (`worktree-output.ts`, `git-availability.ts`,
 * `checkout-status.ts`). Umgesetzt in `adapters/git-cli/` auf der Plattform.
 *
 * Kein Commit, kein Merge, kein Push, kein Rebase, kein Schreiben der
 * Konfiguration; ein neuer Befehl braucht ein neues ADR. `repo` ist immer der
 * Hauptordner (Arbeitsordner des Aufrufs), ein Worktree nur Argument: So bleibt
 * der Arbeitsordner ein Ordner, den es gibt, auch wenn ein Worktree fehlt.
 */
import type { ShellResult } from './claude-cli'

/**
 * Warum `git` kein Ergebnis gab: `missing` kein nutzbares `git` gefunden,
 * `timeout` Zeitlimit überschritten, `failed` lief nicht bis zum Ende,
 * `refused` nicht gestartet, weil ein Name von Branch, Basis oder Commit
 * als Option gelesen werden könnte (`isSafeRefName` in `src/shared/git/ref-name.ts`).
 */
type GitRunReason = 'missing' | 'timeout' | 'failed' | 'refused'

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
  /** `git worktree add --no-track --lock -b <branch> -- <path> <base>`: legt an, ohne Upstream in die Konfiguration zu schreiben, und sperrt gegen `worktree prune`. */
  addWorktree(repo: string, worktree: NewWorktree): Promise<GitRun>
  /** `git worktree list --porcelain`. */
  listWorktrees(repo: string): Promise<GitRun>
  /** `git rev-list --count <base>..<branch> --`: Commits des Branches, die der Basis fehlen. */
  countCommits(repo: string, base: string, branch: string): Promise<GitRun>
  /** `git merge-base --is-ancestor -- <branch> <base>`: Exit 0, wenn die Basis den Branch enthält. */
  isMerged(repo: string, branch: string, base: string): Promise<GitRun>
  /** `git worktree unlock -- <path>`: vor `removeWorktree` und `pruneWorktrees` für Worktrees von Minimap. */
  unlockWorktree(repo: string, path: string): Promise<GitRun>
  /**
   * `git worktree lock -- <path>`: sperrt wieder, wenn `removeWorktree` nach dem
   * Entsperren verweigerte (worktree-management/11); so bleibt alles, wie es war.
   */
  lockWorktree(repo: string, path: string): Promise<GitRun>
  /** `git worktree remove -- <path>`, ohne `--force`: Git verweigert es bei ungespeicherter Arbeit und Sperre. */
  removeWorktree(repo: string, path: string): Promise<GitRun>
  /** `git branch -d -- <branch>`, nie `-D`: Git löscht nur einen zusammengeführten Branch. */
  deleteBranch(repo: string, branch: string): Promise<GitRun>
  /** `git worktree prune`: entfernt alle verwaisten, nicht gesperrten Einträge des Repos. */
  pruneWorktrees(repo: string): Promise<GitRun>
  /**
   * `git ls-files --others --ignored --exclude-standard --directory --no-empty-directory -z`:
   * die ignorierten Dateien des Hauptordners, ganz ignorierte Ordner als `name/`,
   * für `.worktreeinclude` (worktree-management/06), nur lesend.
   */
  listIgnored(repo: string): Promise<GitRun>
}
