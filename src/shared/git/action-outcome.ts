/**
 * Wie eine schreibende Aktion endete (git-integration/04): aus Exit-Code,
 * nicht übersetzten Zeilen (`push --porcelain`, `status --porcelain=v2`) und
 * dem Zustand des Checkouts danach, nie aus dem Text einer Meldung: Git
 * übersetzt ihn (ADR 0016). Reine Funktionen; Fälle in
 * `fixtures/git/action-outcome.json` und `fixtures/git/push-porcelain.json`.
 */
import { stripVTControlCharacters } from '../terminal/vt-control'
import type { CheckoutStatus } from './checkout-status'
import type { GitAction, GitActionReason } from './git-actions'

/** Was nach einem Scheitern über den Checkout bekannt ist; fehlt, wenn Git nichts Lesbares sagte. */
type CheckoutAfter = Pick<CheckoutStatus, 'conflicts' | 'ahead' | 'behind'> | undefined

/** Aktionen, nach denen Konflikte offen bleiben können (I9, I15). */
const MAY_CONFLICT = new Set<GitAction['kind']>(['pull', 'continue', 'stash-apply', 'stash-pop', 'revision'])

/**
 * Der Grund, wenn Git mit `exitCode` ungleich 0 endete:
 * - Konflikte nach Pull, Fortsetzen oder Anwenden eines Stash: `conflict`;
 * - Pull nur vorspulen, und der Branch ist voraus und zurück: `diverged` (I8);
 * - `switch` endet mit 1 (sonst 128), wenn Änderungen im Weg stehen: `local-changes` (I11);
 * - Push mit einer abgewiesenen Zeile in `--porcelain`: `rejected`;
 * - sonst `failed`.
 * Ob `branch -d` einen nicht zusammengeführten Branch verweigerte, prüft der
 * Hauptprozess danach mit `merge-base --is-ancestor` (`not-merged`).
 */
export function failureReason(
  action: GitAction,
  exitCode: number,
  checkout: CheckoutAfter,
  output = ''
): GitActionReason {
  if (MAY_CONFLICT.has(action.kind) && (checkout?.conflicts ?? 0) > 0) return 'conflict'
  if (action.kind === 'pull' && action.mode === 'ff-only' && diverged(checkout)) return 'diverged'
  if ((action.kind === 'switch' || action.kind === 'track') && exitCode === 1) return 'local-changes'
  if (isPush(action) && pushRejected(output)) return 'rejected'
  return 'failed'
}

const diverged = (checkout: CheckoutAfter): boolean => (checkout?.ahead ?? 0) > 0 && (checkout?.behind ?? 0) > 0

const isPush = (action: GitAction): boolean =>
  action.kind === 'push' || action.kind === 'force-push' || action.kind === 'push-upstream'

/**
 * Wies der Remote einen Ref ab, weil er nicht vorspulbar war oder der Stand
 * veraltet ist (`--force-with-lease`)? In `push --porcelain` steht dann eine
 * Zeile `!<TAB><von>:<nach><TAB>[rejected] (<grund>)`. Ein `[remote rejected]`
 * (Hook, geschützter Branch) ist kein Fall für „Force Push“ und zählt nicht.
 */
export function pushRejected(output: string): boolean {
  return stripVTControlCharacters(output)
    .split(/\r?\n|\r/)
    .some((line) => {
      const [flag, , summary] = line.split('\t')
      return flag === '!' && summary !== undefined && summary.startsWith('[rejected]')
    })
}

/** Die letzte nicht leere Zeile aus dem Terminal, ohne Steuerfolgen und `Done` von `--porcelain`; nur zum Zeigen. */
export function lastOutputLine(output: string): string | undefined {
  return stripVTControlCharacters(output)
    .split(/\r?\n|\r/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && line !== 'Done')
    .at(-1)
}
