/**
 * „Änderungen“ in der Git-Leiste (git/06, ADR 0022): die Dateien im
 * Arbeitsordner aus `git status --porcelain=v2 --branch -z`, je mit den Zeilen
 * aus `git diff --raw --numstat` (geändert) und `git diff --cached` (vorgemerkt),
 * dazu Branch und Upstream aus den Kopfzeilen. Fälle in `fixtures/git/working-changes.json`.
 */
import type { GitAnswer } from './git-availability'
import { changedFilesOf, uncommittedOf, type UncommittedFile } from './worktree-details'

/** Zeilen hinzu und weg; `null` bei einer binären Datei. */
export interface LineCount {
  added: number | null
  deleted: number | null
}

/**
 * Eine Datei im Arbeitsordner: was `status` sagt, dazu die Zeilen des
 * vorgemerkten (`staged`) und des nicht vorgemerkten Teils (`unstaged`);
 * `null`, wo es keinen solchen Teil gibt oder Git ihn nicht zählt (neue Dateien, Konflikte).
 */
export interface WorkingChange extends UncommittedFile {
  staged: LineCount | null
  unstaged: LineCount | null
}

/** Die beim Klick sichtbare Vormerkung einschließlich Arbeitskopie und Repository. */
export interface CommitReview {
  branch: string
  head: string
  firstTargets?: { remote: string; targets: string[] }[]
  firstTarget?: string
  chooseRemote?: true
  remotesStamp?: string
  push?: { remote: string; target: string; endpoint: string; choices?: string[] }
  stamp: string
  location: string
}

/** Was die Leiste oben und unter „Änderungen“ zeigt. */
export interface WorkingState {
  rebasePause?: { split: boolean; stamp: string }
  mergeSubject?: string
  review?: CommitReview
  /** Der Commit von `HEAD`; `null` ohne Commit. */
  head: string | null
  /** Der ausgecheckte Branch; `null` bei losgelöstem `HEAD`. */
  branch: string | null
  /** Der Upstream des Branches, etwa `origin/main`; `null` ohne. */
  upstream: string | null
  changes: WorkingChange[]
}

const HEADER = '# branch.head '
const UPSTREAM = '# branch.upstream '

/** Der Wert einer Kopfzeile aus `status`, sonst `null`. */
function headerValue(records: readonly string[], prefix: string): string | null {
  return records.find((record) => record.startsWith(prefix))?.slice(prefix.length) ?? null
}

/** Je Pfad die Zeilen aus `diff -z --raw --numstat`; ohne lesbare Ausgabe leer. */
function linesByPath(run: GitAnswer): Map<string, LineCount> {
  return new Map((changedFilesOf(run) ?? []).map(({ path, added, deleted }) => [path, { added, deleted }]))
}

/**
 * Liest `status` und die Zeilen beider Diffs zusammen. Ohne lesbaren `status`
 * nichts; ein unlesbarer Diff kostet nur seine Zeilen.
 */
export function workingStateOf(status: string, staged: GitAnswer, unstaged: GitAnswer): WorkingState | undefined {
  const read = uncommittedOf(status)
  if (!read) return undefined
  const records = status.split('\0')
  const branch = headerValue(records, HEADER)
  const stagedLines = linesByPath(staged)
  const unstagedLines = linesByPath(unstaged)
  return {
    head: read.head,
    branch: branch === null || branch === '(detached)' ? null : branch,
    upstream: headerValue(records, UPSTREAM),
    changes: read.files.map((file) => ({
      ...file,
      staged: stagedLines.get(file.path) ?? null,
      unstaged: unstagedLines.get(file.path) ?? null
    }))
  }
}
