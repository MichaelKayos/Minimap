/**
 * Ob `git` für Worktrees taugt (ADR 0016): aus den rohen Antworten von
 * `git --version` und `git rev-parse --verify --quiet HEAD` im Ordner. Nur
 * Exit-Codes und die Versionszeile zählen, nie der Text einer Fehlermeldung:
 * Git übersetzt ihn.
 */
import { gitVersionOf, gitVersionSuffices } from './git-version'

/**
 * Warum `git` kein Ergebnis gab: `missing` kein nutzbares `git` gefunden,
 * `timeout` Zeitlimit überschritten, `failed` lief nicht bis zum Ende,
 * `refused` nicht gestartet, weil ein Name von Branch, Basis oder Commit
 * als Option gelesen werden könnte (`isSafeRefName` in `ref-name.ts`).
 */
export type GitRunReason = 'missing' | 'timeout' | 'failed' | 'refused'

/** Eine Antwort von `git`, wie der Port `GitCli` sie gibt: Ausgabe mit Exit-Code oder ein Grund. */
export type GitAnswer = { stdout: string; exitCode: number } | { reason: GitRunReason }

/**
 * `present` taugt; `missing` kein nutzbares `git` (fehlt, antwortet nicht, unter
 * macOS ohne Command Line Tools); `too-old` älter als die Mindestversion;
 * `no-repo` der Ordner gehört zu keinem Repo; `no-commits` Repo ohne Commit,
 * von dem ein Worktree abzweigen könnte.
 */
export type GitAvailability = 'present' | 'missing' | 'too-old' | 'no-repo' | 'no-commits'

/** Exit-Code von `rev-parse --verify --quiet HEAD`, wenn `HEAD` noch auf keinen Commit zeigt. */
const NO_COMMIT_EXIT = 1

/** Der Grund aus `version` (`git --version`) und `head` (`git rev-parse --verify --quiet HEAD`). */
export function gitAvailability(version: GitAnswer, head: GitAnswer): GitAvailability {
  if ('reason' in version || version.exitCode !== 0 || !gitVersionOf(version.stdout)) return 'missing'
  if (!gitVersionSuffices(version.stdout)) return 'too-old'
  if ('reason' in head) return 'missing'
  if (head.exitCode === 0) return 'present'
  // Sonst 128: kein Repo, oder eines, dem Git nicht traut (`safe.directory`); beides nicht nutzbar.
  return head.exitCode === NO_COMMIT_EXIT ? 'no-commits' : 'no-repo'
}
