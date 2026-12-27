/**
 * „Worktree entfernen …“ (worktree-management/17, Spec Q36): ein Worktree, der
 * nie „zusammengeführt“ wird (Squash- oder Rebase-Merge, Merge nur auf dem
 * Remote, keine Commits, aufgegebene Arbeit), verliert seinen Ordner, der
 * Branch bleibt. Nur `git worktree remove` ohne `--force`. Reine Funktionen;
 * Fälle in `fixtures/git/worktree-remove.json`.
 */
import { offerHeld, type OfferFacts } from './worktree-cleanup'
import type { WorktreeState } from './worktrees'

/**
 * Warum der Worktree nicht entfernt wurde. Vor dem ersten Schritt: `unknown`
 * kein Worktree dieses Fensters, `changed` nicht mehr „sauber“ oder „n Commits
 * voraus“ (etwa offene Änderungen) und nicht zusammengeführt neben der Basis (Q39), `running` eine Session läuft darin, `stop-failed` eine freie Session ließ
 * sich nicht beenden,
 * `locked` fremd gesperrt, `detached` ohne Branch (detached HEAD: Kein Branch
 * hielte seine Commits), `git` Git sagte nichts Lesbares oder verweigerte das
 * Entsperren. Danach: `remove-refused` Git verweigerte `worktree remove` (der
 * Worktree bleibt und ist wieder gesperrt), `timeout` es lief zu lange (der
 * Ordner kann halb gelöscht sein).
 */
export const REMOVE_WORKTREE_REASONS = [
  'unknown',
  'changed',
  'running',
  'stop-failed',
  'locked',
  'detached',
  'git',
  'pr-protected',
  'remove-refused',
  'timeout'
] as const
export type RemoveWorktreeReason = (typeof REMOVE_WORKTREE_REASONS)[number]

/** Die Zustände, in denen „Worktree entfernen …“ geht: nichts offen, nichts zum Aufräumen. */
const REMOVABLE: readonly WorktreeState['kind'][] = ['clean', 'ahead']

/**
 * Geht „Worktree entfernen …“ im Zustand `state`? „Sauber“ oder „n Commits
 * voraus“ (Q36); „zusammengeführt“ nur, wenn die Basis nicht im Hauptordner
 * ausgecheckt ist (Q39), sonst räumt „Aufräumen“ auf. Offene Änderungen gehen
 * im Zustand vor (`worktreeState`).
 */
function removable(state: WorktreeState | null | undefined, baseCheckedOut: boolean): boolean {
  if (state?.kind === 'merged') return !baseCheckedOut
  return !!state && REMOVABLE.includes(state.kind)
}

/** Was neben `OfferFacts` über „Worktree entfernen …“ entscheidet. */
interface RemoveOfferFacts extends OfferFacts {
  /** Ohne Branch (detached HEAD): nie, „der Branch bleibt“ hielte seine Commits nicht. */
  detached: boolean
}

/**
 * Wie „Worktree entfernen …“ dasteht: `offered` als Eintrag, `blocked`
 * gesperrt mit dem Wort, warum (sperrende Sessions, offene Terminals, eine fremde Sperre; freie
 * beendet die Rückfrage, Q38), `none` gar nicht, auch nie ohne Branch.
 */
export function removeOffer(
  state: WorktreeState | null | undefined,
  { baseCheckedOut, detached, ...holds }: RemoveOfferFacts
): 'offered' | 'blocked' | 'none' {
  if (detached || !removable(state, baseCheckedOut)) return 'none'
  return offerHeld(holds) ? 'blocked' : 'offered'
}

/** Was der Hauptprozess unmittelbar vor dem ersten Schritt feststellt. */
export interface RemoveFacts {
  /** Der Zustand, frisch aus Ordner, `git status` und `rev-list --count`. */
  state: WorktreeState | null
  /** Hält ihn etwas, das Minimap nicht beendet (`heldBack`)? */
  running: boolean
  /** Ist die Basis im Hauptordner ausgecheckt (`baseCheckedOut`, Q39)? */
  baseCheckedOut: boolean
  /** Meldet Git ihn als gesperrt (ab 2.31)? */
  locked: boolean
  /** Hat Minimap ihn angelegt (und mit `--lock` gesperrt)? Nur dann löst sie seine Sperre. */
  own: boolean
  /** Ohne Branch (detached HEAD), frisch aus der Liste von Git. */
  detached: boolean
}

/**
 * Warum nicht entfernt werden darf; `undefined`: darf. Wie beim Aufräumen alles
 * vor dem ersten Schritt; eine fremde Sperre löst Minimap nie (`locked`). Einen
 * fremd angelegten, ungesperrten Worktree entfernt sie, wie Git selbst.
 */
export function removeRefusal({
  state,
  running,
  locked,
  own,
  baseCheckedOut,
  detached
}: RemoveFacts): RemoveWorktreeReason | undefined {
  if (!removable(state, baseCheckedOut)) return 'changed'
  if (detached) return 'detached'
  if (running) return 'running'
  return locked && !own ? 'locked' : undefined
}
