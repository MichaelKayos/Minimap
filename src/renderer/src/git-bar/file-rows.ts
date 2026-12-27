/**
 * Datei-Zeilen der Git-Leiste (git/06): Buchstabe, Name, Ordner und Zeilen,
 * unter „Änderungen“ und in den Details eines Commits gleich, und welcher Diff
 * zu einer Zeile gehört. Unter „Änderungen“ stehen Konflikte zuerst, dann
 * „Vorgemerkt“ und „Geändert“; eine teils vorgemerkte Datei steht in beiden.
 */
import { sameDiffTarget, type GitDiffTarget } from '../../../shared/git/git-bar'
import type { CommitDetails } from '../../../shared/git/commit-details'
import type { LineCount, WorkingChange } from '../../../shared/git/working-changes'
import type { UncommittedChange } from '../../../shared/git/worktree-details'

/** Eine Zeile: die Datei, ihre Art, die Zeilen und der Diff, den ein Klick öffnet. */
export interface GitFileRow {
  key: string
  path: string
  /** Ordner und Name getrennt; der Ordner ist leer an der Wurzel. */
  folder: string
  name: string
  change: UncommittedChange
  lines: LineCount | null
  target: GitDiffTarget
}

/** Ob diese Datei-Zeile den aktuell im Feld angezeigten Diff zeigt. */
export function isShownDiff(shownDiff: GitDiffTarget | undefined, target: GitDiffTarget): boolean {
  return !!shownDiff && sameDiffTarget(shownDiff, target)
}

/** Ordner und Name eines Pfads mit `/`; ein neuer Ordner (`name/`) behält seinen Strich. */
export function splitPath(path: string): { folder: string; name: string } {
  const trimmed = path.endsWith('/') ? path.slice(0, -1) : path
  const at = trimmed.lastIndexOf('/')
  const name = at < 0 ? path : path.slice(at + 1)
  return { folder: at < 0 ? '' : trimmed.slice(0, at), name }
}

const row = (
  key: string,
  file: { path: string; change: UncommittedChange },
  lines: LineCount | null,
  target: GitDiffTarget
): GitFileRow => ({ key, path: file.path, ...splitPath(file.path), change: file.change, lines, target })

/** Die Gruppen unter „Änderungen“; leere fallen weg. */
interface ChangeGroups {
  conflicts: GitFileRow[]
  staged: GitFileRow[]
  unstaged: GitFileRow[]
}

export function changeGroups(changes: readonly WorkingChange[]): ChangeGroups {
  const groups: ChangeGroups = { conflicts: [], staged: [], unstaged: [] }
  for (const file of changes) {
    const { path, from } = file
    if (file.change === 'conflict') {
      groups.conflicts.push(row(`c:${path}`, file, file.unstaged, { kind: 'unstaged', path, from }))
      continue
    }
    if (file.change === 'untracked') {
      groups.unstaged.push(row(`u:${path}`, file, null, { kind: 'untracked', path, from }))
      continue
    }
    if (file.staging !== 'unstaged')
      groups.staged.push(row(`s:${path}`, file, file.staged, { kind: 'staged', path, from }))
    if (file.staging !== 'staged')
      groups.unstaged.push(row(`w:${path}`, file, file.unstaged, { kind: 'unstaged', path, from }))
  }
  return groups
}

/** Die Dateien eines Commits als Zeilen, je mit ihrem Diff gegen den ersten Elter. */
export function commitFileRows(details: Pick<CommitDetails, 'hash' | 'files'>): GitFileRow[] {
  return details.files.map((file) =>
    row(`${details.hash}:${file.path}`, file, file, {
      kind: 'commit',
      hash: details.hash,
      path: file.path,
      from: file.from
    })
  )
}
