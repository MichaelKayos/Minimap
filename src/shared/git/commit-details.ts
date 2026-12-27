/**
 * Details eines Commits in der Git-Leiste (git/06, ADR 0022): Nachricht, Autor,
 * Zeit, Hash und Eltern aus `git show -s`, die Dateien aus
 * `git show --raw --numstat` (gelesen wie in `worktree-details.ts`). Die Ansicht eines Worktrees liest
 * einen Commit genauso (worktree-management/34). Fälle in `fixtures/git/history.json`.
 */
import type { GitAnswer } from './git-availability'
import { isFullHash } from './history'
import type { CommittedFile } from './worktree-details'

/** So viele Dateien eines Commits gehen höchstens an die Seite; die Zahl aller kommt mit. */
export const MAX_COMMIT_FILES = 500

/** Das Format für `git show -s -z`: Hash, Eltern, Autor, Zeit, ganze Nachricht (`git-cli.ts`). */
export const MESSAGE_FORMAT = '%H%x00%P%x00%an%x00%at%x00%B'

/** Was `git show -s` über einen Commit sagt. `time` in Millisekunden, `body` die Nachricht ohne Betreff. */
interface CommitMessage {
  hash: string
  parents: string[]
  author: string
  time: number
  subject: string
  body: string
}

/** Die Details: Nachricht und Dateien (gegen den ersten Elter), höchstens `MAX_COMMIT_FILES`; `fileCount` zählt alle. */
export interface CommitDetails extends CommitMessage {
  files: CommittedFile[]
  fileCount: number
}

const SECONDS = /^\d+$/

/** Betreff und Nachricht aus `%B`: die erste Zeile, dann der Rest ohne Leerzeilen an den Rändern. */
function splitMessage(message: string): { subject: string; body: string } {
  const text = message.replace(/\r\n/g, '\n')
  const end = text.indexOf('\n')
  if (end < 0) return { subject: text.trim(), body: '' }
  return { subject: text.slice(0, end).trim(), body: text.slice(end + 1).replace(/^\n+|\s+$/g, '') }
}

/** Liest `git show -s -z --format=<MESSAGE_FORMAT>`; die Nachricht steht zuletzt und endet mit `\0`. */
export function commitMessageOf(run: GitAnswer): CommitMessage | undefined {
  if ('reason' in run || run.exitCode !== 0) return undefined
  const fields = run.stdout.replace(/\0$/, '').split('\0')
  if (fields.length !== 5) return undefined
  const [hash, parents, author, seconds, message] = fields as [string, string, string, string, string]
  const parentList = parents === '' ? [] : parents.split(' ')
  if (!isFullHash(hash) || !SECONDS.test(seconds) || !parentList.every(isFullHash)) return undefined
  return { hash, parents: parentList, author, time: Number(seconds) * 1000, ...splitMessage(message) }
}
