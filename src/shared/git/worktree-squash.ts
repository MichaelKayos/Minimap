/**
 * Squash-Merge erkennen (worktree-management/17, Spec Q37), nur lesend: Steht
 * jede Datei, die der Branch seit der Abzweigung geändert hat
 * (`git diff --name-only <basis>...<branch>`), in der Basis genauso
 * (`git diff --quiet <basis> <branch> -- <dateien>`), steckt sein Inhalt in der
 * Basis. Reine Funktionen; Fälle in `fixtures/git/worktree-squash.json`.
 */
import type { GitAnswer } from './git-availability'

/**
 * So viele Zeichen dürfen die Pfade zusammen höchstens haben: Unter Windows
 * fasst eine Befehlszeile etwa 32 000 Zeichen, dazu kommen `git` und die Namen.
 */
export const MAX_SQUASH_PATH_CHARS = 24_000

/**
 * Die Pfade, die `git diff --quiet` vergleicht; `undefined`: kein Vergleich, der
 * Branch gilt nicht als per Squash zusammengeführt. Ohne Pfad vergliche Git
 * ganze Bäume, und ein Branch, dessen Commits sich aufheben, ist nicht
 * „zusammengeführt“; zu viele Pfade sprengten die Befehlszeile.
 */
export function squashPathsOf(paths: readonly string[]): readonly string[] | undefined {
  if (paths.length === 0) return undefined
  const length = paths.reduce((sum, path) => sum + path.length + 1, 0)
  return length > MAX_SQUASH_PATH_CHARS ? undefined : paths
}

/**
 * Aus `git diff --quiet <basis> <branch> -- <dateien>`: wahr, wenn die Dateien
 * in beiden gleich stehen (Exit 0), falsch bei einem Unterschied (Exit 1),
 * sonst nichts. Nur der Exit-Code zählt.
 */
export function sameContentOf(run: GitAnswer): boolean | undefined {
  if ('reason' in run) return undefined
  if (run.exitCode === 0) return true
  return run.exitCode === 1 ? false : undefined
}
