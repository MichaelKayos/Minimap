/**
 * Naht „Git“ (ADR 0016, 0017): die Befehle, die Minimap von `git` will, mit
 * Namen statt freiem Aufruf. Die Ausgabe kommt ungelesen; was sie bedeutet,
 * entscheidet `src/shared/git/` (`worktree-output.ts`, `git-availability.ts`,
 * `checkout-status.ts`). Umgesetzt in `adapters/git-cli/` auf der Plattform.
 *
 * Schreibende Befehle nur die der Git-Leiste aus ADR 0022 (Git-Leiste,
 * `git-write.ts`) und die lokalen Workflow-Aktionen nach ADR 0021 und 0022
 * (bestätigter Commit); kein Push oder Schreiben der Konfiguration. Ein neuer
 * Befehl braucht ein neues ADR. `repo` ist für die Worktree-Verwaltung und die
 * Git-Leiste der Hauptordner (Arbeitsordner des Aufrufs), ein Worktree nur
 * Argument: So bleibt der Arbeitsordner ein Ordner, den es gibt, auch wenn ein
 * Worktree fehlt. Die lokalen Aktionen des Workflows laufen dagegen in der
 * ausgewählten Arbeitskopie. `status` und `listIgnored` laufen im Ordner, über
 * den sie etwas sagen (`folder`).
 * Die Ansicht eines Worktrees (worktree-management/16) liest nur: `commitLog`,
 * `changedFiles`, dazu `countCommits` in beide Richtungen und `status`. Den
 * Squash-Merge erkennen `committedPaths` (über alles, `.`) und `sameContent`
 * (worktree-management/17), den Diff einer Datei liest `fileDiff`
 * (worktree-management/30), einen ihrer Commits (34) die Befehle der
 * Git-Leiste: `commitMessage`, `commitFiles`, `commitPatch`. Die Git-Leiste
 * (git/06, ADR 0022) liest nur, mit den Befehlen aus `GitBarCli`; was sie bedeuten, entscheiden `history.ts`,
 * `commit-details.ts`, `working-changes.ts` und `diff-lines.ts`.
 */
import type { GitRunReason } from '../../shared/git/git-availability'
import type { ShellResult } from '../../shared/claude/claude-cli'
import type { GitWriteCommands } from './git-write'

/** Ein Exit-Code ungleich 0 ist ein Ergebnis, kein Grund. */
export type GitRun = ShellResult | { reason: GitRunReason }

/**
 * Ein neuer Worktree: Ordner, neuer Branch und wovon er abzweigt (Branch oder Commit). Mit `existing` gibt es den Branch
 * schon (workflows/74): Git checkt ihn aus, wie er ist, und `base` ist nur sein Stand.
 */
interface NewWorktree {
  path: string
  branch: string
  base: string
  existing?: boolean
}

/**
 * Was die Git-Leiste liest (git/06, ADR 0022): nur Lesebefehle mit
 * `--no-optional-locks`, ohne Fetch, ohne Programm aus der Konfiguration
 * (`--no-ext-diff --no-textconv`), immer im Hauptordner `repo`. Ein Commit
 * nur als voller Hash, eine Datei nur als Pfad nach `--` mit `--literal-pathspecs`.
 */
export interface GitBarCli {
  /** Begrenzte Leseansichten ohne Checkout oder Schreibzugriff. */
  inspectRepository(repo: string, query: import('../../shared/git/explore').Inspection): Promise<GitRun>
  /**
   * `git log --first-parent --no-color --no-show-signature -z --max-count=<count> --format=<HISTORY_FORMAT> HEAD --`:
   * die Linie des aktuellen Branches, neueste zuerst.
   */
  history(repo: string, count: number, scope?: import('../../shared/git/explore').HistoryScope): Promise<GitRun>
  /**
   * `git log --no-color --no-show-signature -z --max-count=<MAX_MERGED_COMMITS> --format=<HISTORY_FORMAT> <base>..<merged> --`:
   * die Commits, die ein Merge hereinholte (`base` sein erster, `merged` sein zweiter Elter).
   */
  mergedCommits(repo: string, base: string, merged: string): Promise<GitRun>
  /** `git show -s --no-color --no-show-signature -z --format=<MESSAGE_FORMAT> <hash> --`: Nachricht, Autor, Zeit. */
  commitMessage(repo: string, hash: string): Promise<GitRun>
  /**
   * `git -c log.diffMerges=separate show --no-color --no-ext-diff --no-textconv --no-show-signature --root -m --first-parent -z --raw --numstat -M --format= <hash> --`:
   * die Dateien des Commits gegen seinen ersten Elter, die Wurzel gegen nichts,
   * auch wenn `log.diffMerges`, `log.showRoot` oder `log.showSignature` anderes einstellen.
   */
  commitFiles(repo: string, hash: string): Promise<GitRun>
  /**
   * `git -c log.diffMerges=separate --literal-pathspecs show --no-color --no-ext-diff --no-textconv --no-show-signature --root -m --first-parent -M --format= <hash> -- <paths…>`:
   * der Diff einer Datei des Commits; bei Umbenennung beide Pfade.
   */
  commitPatch(repo: string, hash: string, paths: readonly string[]): Promise<GitRun>
  /** `git diff [--cached] --no-color --no-ext-diff --no-textconv -z --raw --numstat -M --`: die Zeilen je Datei im Arbeitsordner. */
  workingFiles(repo: string, staged: boolean): Promise<GitRun>
  /** `git --literal-pathspecs diff [--cached] --no-color --no-ext-diff --no-textconv -M -- <paths…>`: der Diff einer Datei im Arbeitsordner. */
  workingPatch(repo: string, staged: boolean, paths: readonly string[]): Promise<GitRun>
  /** `git diff --cached --no-color --no-ext-diff --no-textconv -M --`: der gesamte vorgemerkte Diff für den Nachrichtenvorschlag (git-integration/07). */
  stagedDiff(repo: string): Promise<GitRun>
  /** `git stash list -z --no-color --format=<STASH_LIST_FORMAT>`: die Stashes, neueste zuerst (git-integration/10). */
  stashList(repo: string): Promise<GitRun>
  /**
   * `git stash show --no-color --no-ext-diff --no-textconv -z --raw --numstat -M <hash>`:
   * die verfolgten Dateien eines Stashes; die nicht verfolgten liest `commitFiles`
   * an seinem dritten Elter, den Diff einer Datei `commitPatch`.
   */
  stashFiles(repo: string, hash: string): Promise<GitRun>
  /** `git for-each-ref --sort=-committerdate --format=<LOCAL_BRANCHES_FORMAT> refs/heads`: lokale Branches mit Upstream, Stand und Worktree (git-integration/11). */
  localBranches(repo: string): Promise<GitRun>
  /** `git for-each-ref --sort=-committerdate --format=<REMOTE_BRANCHES_FORMAT> refs/remotes/origin`: Branches auf origin (git-integration/11). */
  remoteBranches(repo: string, remote?: string): Promise<GitRun>
}

/** Der Vergleich einer committeten Datei: der Branch (oder Commit) gegen seine Abzweigung von der Basis. */
interface FileDiffRange {
  /** Direkter Vergleich statt der Änderungen seit der Abzweigung. */
  endpoints?: true
  base: string
  branch: string
}

/** SHA-256 über den vollständigen Indexvergleich gegen den genannten Elternstand. */
export interface ConfirmedIndex {
  branch: string
  head: string
  stamp: string
}

export interface GitCli extends GitWriteCommands, GitBarCli {
  /** Nur für den eingeschalteten Autopilot (ADR 0029). */
  checkUpstream(repo: string, remote: string, ref: string): Promise<GitRun>
  upstream(repo: string): Promise<GitRun>
  fetch(repo: string, remote: string): Promise<GitRun>
  /** Nur für einen Lauf zu einem Pull Request (ADR 0029): genau dieser Branch, ohne Tags und ohne andere Referenzen. */
  fetchBranch(repo: string, remote: string, branch: string): Promise<GitRun>
  /** Der lokale Branch auf den geholten, nur vorwärts; Git lehnt ab, wenn er in einem Worktree ausgecheckt ist. */
  advanceBranch(repo: string, remote: string, branch: string): Promise<GitRun>
  remoteTip(repo: string, remote: string, branch: string): Promise<GitRun>
  fastForward(repo: string, commit?: string): Promise<GitRun>
  /** Prüfdiff seit der Abzweigung im Hauptordner, bei Umbenennung mit beiden Pfaden (ADR 0023). */
  branchPatch(repo: string, base: string, branch: string, paths: readonly string[]): Promise<GitRun>
  /** Offene Änderungen im Worktree gegen HEAD, einschließlich vorgemerkter Änderungen. */
  openPatch(folder: string, paths: readonly string[]): Promise<GitRun>
  /** Effektive Arbeitskopie nach Auswertung der Git-Konfiguration, auch bei core.worktree. */
  effectiveRoot(repo: string): Promise<GitRun>
  /** Aktueller Branch mit vollständigem Upstream und Push-Remote. */
  pushRemotes(repo: string): Promise<GitRun>
  pushConfig(repo: string, remote?: string): Promise<GitRun>
  containsCommit(repo: string, ancestor: string, head: string): Promise<GitRun>
  pushTargets(repo: string): Promise<GitRun>
  pushUrls(repo: string, remote: string, write: boolean): Promise<GitRun>
  panelCommitInfo(repo: string, hash: string): Promise<GitRun>
  panelCommitDelta(repo: string, base: string, hash: string): Promise<GitRun>
  publishedRefs(repo: string, hash: string): Promise<GitRun>
  setTracking(repo: string, branch: string, remote: string, target: string): Promise<GitRun>
  /** Die Plattform prüft unmittelbar nach der Programmsuche nochmals Ordner und Widerruf. */
  guarded?(current: () => boolean, validate: () => Promise<boolean>, timedOut: () => void): GitCli
  /** ADR 0021. Konfiguration mit externen Treibern, Hooks oder umgelenkten Arbeitsordnern sperrt den Zugriff; je Zeile Herkunft und Name. */
  workflowSafe(repo: string): Promise<GitRun>
  workflowTip(repo: string, branch: string): Promise<GitRun>
  workflowIndex(repo: string, head: string): Promise<GitRun>
  workflowCommit(repo: string, message: string, index: ConfirmedIndex, allowed: () => Promise<boolean>): Promise<GitRun>
  workflowMerge(repo: string, hash: string): Promise<GitRun>
  workflowRebase(repo: string, hash: string): Promise<GitRun>
  /** `git --version`. */
  version(): Promise<GitRun>
  /** `git --no-optional-locks status --porcelain=v2 --branch -z` im Ordner. Bei Entfernung immer mit `--untracked-files=all`. */
  status(folder: string, purpose?: 'removal'): Promise<GitRun>
  /** `git rev-parse --verify --quiet HEAD`: der Commit von `HEAD`; Exit 1 ohne Commit, 128 ohne Repo. */
  head(repo: string): Promise<GitRun>
  /** Nur für den expliziten Markdown-Vergleich (ADR 0020). */
  headEntry(repo: string, path: string): Promise<GitRun>
  readBlob(repo: string, object: string): Promise<GitRun>
  /** `git symbolic-ref --quiet --short HEAD`: der ausgecheckte Branch, die Basis eines neuen Worktrees; Exit 1 ohne Branch. */
  currentBranch(repo: string): Promise<GitRun>
  /** `git for-each-ref --format=%(refname) refs/heads`: die lokalen Branches, zur Wahl der Basis. */
  listBranches(repo: string): Promise<GitRun>
  /** `git worktree add --no-track --lock -b <branch> -- <path> <base>`: legt an, ohne Upstream in die Konfiguration zu schreiben, und sperrt gegen `worktree prune`. `signal` bricht ab (worktree-management/19). */
  addWorktree(repo: string, worktree: NewWorktree, signal?: AbortSignal): Promise<GitRun>
  /** `git worktree list --porcelain`. */
  listWorktrees(repo: string): Promise<GitRun>
  /** Vom Index erfasste Inbox-Dateien. Die Herkunft darf nie aus der Dateizeit folgen. */
  trackedInbox(repo: string): Promise<GitRun>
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
  changedFiles(repo: string, base: string, branch: string, mode?: 'endpoints'): Promise<GitRun>
  /**
   * Der Diff einer Datei aus der Ansicht eines Worktrees, nur lesend (worktree-management/30):
   * `git --literal-pathspecs diff --no-color --no-ext-diff --no-textconv -M <base>...<branch> -- <paths…>`
   * im Hauptordner; mit `'HEAD'`
   * `git --literal-pathspecs diff --no-color --no-ext-diff --no-textconv -M HEAD -- <paths…>`
   * im Ordner `folder`, über den er etwas sagt. Den Diff in einem Commit liest
   * `commitPatch`. Bei Umbenennung beide Pfade; ohne Pfad startet kein `git`.
   */
  fileDiff(folder: string, against: FileDiffRange | 'HEAD', paths: readonly string[]): Promise<GitRun>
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
