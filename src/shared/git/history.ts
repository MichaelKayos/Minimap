/**
 * Der Verlauf in der Git-Leiste (git/06, ADR 0022): die Linie des aktuellen
 * Branches (erste Eltern ab `HEAD`) und je Merge die Commits, die er
 * hereinholte. Reine Funktionen über die rohe Ausgabe von `git log`; Fälle in
 * `fixtures/git/history.json`. Unlesbar heißt immer „nichts“ (`undefined`), nie „keine“.
 */
import type { GitAnswer } from './git-availability'

/** So viele Commits der Linie liest ein Aufruf zuerst; „Ältere laden“ holt je so viele mehr. */
export const HISTORY_PAGE = 100

/** Mehr Commits der Linie liest ein Aufruf nie. */
export const MAX_HISTORY_COMMITS = 2000

/** So viele zusammengeführte Commits liest die Leiste je Merge; die Zahl aller kommt mit. */
export const MAX_MERGED_COMMITS = 30

/** Ein Commit im Verlauf. `time` in Millisekunden, `refs` die Namen aus `%D` ohne `HEAD -> `. */
export interface HistoryCommit {
  hash: string
  parents: string[]
  author: string
  time: number
  subject: string
  refs: string[]
}

/** Was ein Merge der Linie hereinholte (`<erster Elter>..<zweiter Elter>`): die neuesten Commits und wie viele es sind. */
interface MergedCommits {
  commits: HistoryCommit[]
  /** Alle Commits, die der Merge hereinholte; `null`, wenn Git sie nicht zählen konnte. */
  count: number | null
}

/** Ein Commit der Linie; an einem Merge, was er hereinholte (`null` ohne Merge oder wenn Git nichts Lesbares sagte). */
export interface LineCommit extends HistoryCommit {
  merged: MergedCommits | null
}

/** Der Verlauf: die Linie, neueste zuerst, und ob es ältere Commits gibt. */
export interface History {
  line: LineCommit[]
  more: boolean
}

/** Ein voller Hash, wie `git log` ihn nennt (SHA-1 oder SHA-256). */
export const FULL_HASH = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/
const SECONDS = /^\d+$/

/** Das Format für `git log -z`: Hash, Eltern, Autor, Zeit, Betreff, Refs (`git-cli.ts`). */
export const HISTORY_FORMAT = '%H%x00%P%x00%an%x00%at%x00%s%x00%D'

/** Felder je Commit in `HISTORY_FORMAT`. */
const FIELDS = 6

/** Die Namen aus `%D`, etwa `HEAD -> main, origin/main, tag: v1`: `HEAD -> ` fällt weg, ein losgelöster `HEAD` bleibt. */
export function refsOf(decoration: string): string[] {
  if (decoration === '') return []
  return decoration.split(', ').map((ref) => (ref.startsWith('HEAD -> ') ? ref.slice('HEAD -> '.length) : ref))
}

/** Ein Commit aus seinen Feldern; `undefined`, wenn Hash, Eltern oder Zeit nicht passen. */
function commitOf([hash, parents, author, seconds, subject, refs]: string[]): HistoryCommit | undefined {
  const parentList = parents === '' ? [] : (parents ?? '').split(' ')
  if (
    !FULL_HASH.test(hash ?? '') ||
    !SECONDS.test(seconds ?? '') ||
    !parentList.every((parent) => FULL_HASH.test(parent))
  )
    return undefined
  return {
    hash: hash!,
    parents: parentList,
    author: author ?? '',
    time: Number(seconds) * 1000,
    subject: subject ?? '',
    refs: refsOf(refs ?? '')
  }
}

/**
 * Liest `git log -z --format=<HISTORY_FORMAT>`: Felder und Commits enden je mit
 * `\0`. Ein Betreff enthält weder `\0` noch einen Zeilenumbruch.
 */
export function historyLogOf(run: GitAnswer): HistoryCommit[] | undefined {
  if ('reason' in run || run.exitCode !== 0) return undefined
  const fields = run.stdout.split('\0')
  // Das letzte `\0` lässt ein leeres Feld zurück.
  if (fields.length % FIELDS === 1 && fields.at(-1) === '') fields.pop()
  if (fields.length % FIELDS !== 0) return undefined
  const commits: HistoryCommit[] = []
  for (let at = 0; at < fields.length; at += FIELDS) {
    const commit = commitOf(fields.slice(at, at + FIELDS))
    if (!commit) return undefined
    commits.push(commit)
  }
  return commits
}

/** Ein Merge: mehr als ein Elter. */
export const isMerge = (commit: Pick<HistoryCommit, 'parents'>): boolean => commit.parents.length > 1

/** Ein Hash, wie `git log` ihn nennt; nur solche gehen an `git show`. */
export const isFullHash = (value: string): boolean => FULL_HASH.test(value)
