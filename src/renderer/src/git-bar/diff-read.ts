/**
 * Was ein Feld mit Diff (git/06, worktree-management/30) aus der Antwort des
 * Hauptprozesses macht (aus `use-diff-read.ts` gezogen, infrastructure/27): die
 * Zeilen, den Grund, warum es keine gibt, und ob eine neue Antwort nur die alte
 * ist. Reine Funktionen; wann gefragt wird und welche Antwort zählt, bleibt im Composable.
 */
import { countedLines, diffLinesOf, type DiffView } from '../../../shared/git/diff-lines'
import type { GitPatch } from '../../../shared/git/git-bar'

/** Die Antwort des Hauptprozesses: der Patch mit allem, was dazugehört, oder ein Grund. */
export type DiffAnswer<T, R> = ({ ok: true } & T) | { ok: false; reason: R }
/** Was das Feld hält: die gelesenen Zeilen mit der Antwort oder den Grund, warum es keine gibt. */
export type DiffRead<T, R> = { kind: 'read'; view: DiffView; answer: T } | { kind: 'failed'; reason: R }

/** Die Antwort als Stand des Feldes. */
export function diffReadOf<T extends GitPatch, R>(result: DiffAnswer<T, R>): DiffRead<T, R> {
  return result.ok
    ? { kind: 'read', view: diffLinesOf(result.patch), answer: result }
    : { kind: 'failed', reason: result.reason }
}

/** Gleicher Inhalt wie der gelesene Stand: Er bleibt derselbe, nichts wird neu gezeichnet. */
export function sameDiffAnswer<T, R>(read: DiffRead<T, R> | undefined, result: unknown): boolean {
  return read?.kind === 'read' && JSON.stringify(read.answer) === JSON.stringify(result)
}

/** Was das Feld zeigt: Antwort, Zeilen, Zählung und Kürzung, wenn es einen Diff gibt; sonst den Grund. */
export function diffShown<T extends GitPatch, R>(read: DiffRead<T, R> | undefined) {
  const shown = read?.kind === 'read' ? read : undefined
  return {
    answer: shown?.answer,
    view: shown?.view,
    /** Die gezählten Zeilen dazu und weg. */
    counts: shown && countedLines(shown.view),
    truncated: shown?.answer.truncated ?? false,
    reason: read?.kind === 'failed' ? read.reason : undefined
  }
}
