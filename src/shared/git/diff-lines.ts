/**
 * Der Diff einer Datei im Feld (git/06, git-integration I20): aus dem Text von
 * `git diff` bzw. `git show` die Abschnitte mit ihren Zeilen, hinzugefügt,
 * entfernt oder unverändert, mit Nummern alt und neu. Auch der kombinierte Diff
 * einer Datei im Konflikt (`@@@`): Dort zählt nur die neue Seite. Fälle in
 * `fixtures/git/diff-lines.json`.
 */
import type { GitPatch } from './git-bar'

/** So viele Bytes eines Diffs gehen höchstens an die Seite; was darüber liegt, fehlt mit `truncated`. */
export const MAX_PATCH_BYTES = 1_000_000

/** So viele Zeilen zeigt der Diff aus der Ansicht eines Worktrees höchstens (worktree-management/30). */
export const MAX_DIFF_LINES = 5_000

/** Was `git diff` statt der Zeilen einer Binärdatei sagt, für eine nicht verfolgte Datei, die `git` nicht kennt. */
export const BINARY_PATCH = 'Binary files /dev/null and b/file differ\n'

type DiffLineKind = 'added' | 'removed' | 'context'

interface DiffLine {
  kind: DiffLineKind
  /** Nummer in der alten Fassung; `null` bei hinzugefügten Zeilen und im kombinierten Diff. */
  old: number | null
  /** Nummer in der neuen Fassung; `null` bei entfernten Zeilen. */
  new: number | null
  text: string
}

interface DiffHunk {
  /** Die Kopfzeile, etwa `@@ -1,7 +1,7 @@ title`. */
  header: string
  lines: DiffLine[]
}

/** `binary`: Git nennt die Datei binär, ohne Zeilen. */
export interface DiffView {
  binary: boolean
  hunks: DiffHunk[]
}

/** Kopf eines Abschnitts: so viele `@` wie Seiten plus eins, die Bereiche, wieder die `@`. */
const HUNK = /^(@{2,}) ((?:[-+]\d+(?:,\d+)? ?)+)\1(.*)$/

/** Start der alten (erste `-`) und neuen (`+`) Nummern aus den Bereichen eines Kopfes. */
function startsOf(ranges: string, combined: boolean): { old: number | null; new: number } {
  const start = (sign: string) => Number(new RegExp(`\\${sign}(\\d+)`).exec(ranges)?.[1] ?? 0)
  return { old: combined ? null : start('-'), new: start('+') }
}

/** Die Art einer Zeile nach ihren Zeichen vorn (eines je Seite). */
function kindOf(marks: string): DiffLineKind {
  if (marks.includes('+')) return 'added'
  if (marks.includes('-')) return 'removed'
  return 'context'
}

/** Ein Abschnitt in Arbeit: wie viele Zeichen vorn stehen und die nächsten Nummern. */
interface Cursor {
  hunk: DiffHunk
  width: number
  old: number | null
  new: number
}

function readLine(line: string, cursor: Cursor): void {
  // „\ No newline at end of file“ gehört zur Zeile davor.
  if (line.startsWith('\\')) return
  const kind = kindOf(line.slice(0, cursor.width))
  const text = line.slice(cursor.width)
  const old = kind === 'added' || cursor.old === null ? null : cursor.old++
  const next = kind === 'removed' ? null : cursor.new++
  cursor.hunk.lines.push({ kind, old, new: next, text })
}

/** Liest den Text eines Diffs; Kopfzeilen vor dem ersten Abschnitt zählen nicht. */
export function diffLinesOf(patch: string): DiffView {
  const hunks: DiffHunk[] = []
  let binary = false
  let cursor: Cursor | undefined
  for (const line of patch.replace(/\r?\n$/, '').split(/\r?\n/)) {
    const head = HUNK.exec(line)
    if (head) {
      const width = head[1]!.length - 1
      const hunk: DiffHunk = { header: line, lines: [] }
      hunks.push(hunk)
      cursor = { hunk, width, ...startsOf(head[2]!, width > 1) }
    } else if (line.startsWith('diff ')) cursor = undefined
    else if (cursor) readLine(line, cursor)
    else if (/^Binary files .* differ$/.test(line) || line === 'GIT binary patch') binary = true
  }
  return { binary, hunks }
}

/** Eine neue, nicht verfolgte Datei als Diff: jede Zeile hinzugefügt. */
export function addedFilePatch(text: string): string {
  if (text === '') return ''
  const lines = text.replace(/\r?\n$/, '').split(/\r?\n/)
  return `@@ -0,0 +1,${lines.length} @@\n${lines.map((line) => `+${line}`).join('\n')}\n`
}

/** Wie viele Zeilen dazukamen und weggingen. */
export function countedLines(view: DiffView): { added: number; removed: number } {
  const kinds = view.hunks.flatMap((hunk) => hunk.lines.map((line) => line.kind))
  return {
    added: kinds.filter((kind) => kind === 'added').length,
    removed: kinds.filter((kind) => kind === 'removed').length
  }
}

/** Wo die ersten `count` Zeilen enden; hat der Text weniger, sein Ende. */
function endOfLines(text: string, count: number): number {
  let end = 0
  for (let line = 0; line < count; line++) {
    const at = text.indexOf('\n', end)
    if (at < 0) return text.length
    end = at + 1
  }
  return end
}

/** Höchstens `MAX_PATCH_BYTES` Zeichen, bis zum Ende der letzten ganzen Zeile, und höchstens `maxLines` Zeilen. */
export function cappedPatch(patch: string, maxLines?: number): GitPatch {
  let end = patch.length
  if (end > MAX_PATCH_BYTES) end = patch.lastIndexOf('\n', MAX_PATCH_BYTES - 1) + 1 || MAX_PATCH_BYTES
  if (maxLines !== undefined) end = Math.min(end, endOfLines(patch, maxLines))
  return { patch: patch.slice(0, end), truncated: end < patch.length }
}
