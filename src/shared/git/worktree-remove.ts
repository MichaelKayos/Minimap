/**
 * „Worktree entfernen …“ (worktree-management/17, Spec Q36): ein Worktree, der
 * nie „zusammengeführt“ wird (Squash- oder Rebase-Merge, Merge nur auf dem
 * Remote, keine Commits, aufgegebene Arbeit), verliert seinen Ordner, der
 * Branch bleibt. Nur `git worktree remove` ohne `--force`. Reine Funktionen;
 * Fälle in `fixtures/git/worktree-remove.json`.
 */
import type { WorktreeState } from './worktrees'

/**
 * Warum der Worktree nicht entfernt wurde. Vor dem ersten Schritt: `unknown`
 * kein Worktree dieses Fensters, `changed` nicht mehr „sauber“ oder „n Commits
 * voraus“ (etwa offene Änderungen), `running` eine Session läuft darin,
 * `locked` fremd gesperrt, `git` Git sagte nichts Lesbares oder verweigerte das
 * Entsperren. Danach: `remove-refused` Git verweigerte `worktree remove` (der
 * Worktree bleibt und ist wieder gesperrt), `timeout` es lief zu lange (der
 * Ordner kann halb gelöscht sein).
 */
export const REMOVE_WORKTREE_REASONS = [
  'unknown',
  'changed',
  'running',
  'locked',
  'git',
  'remove-refused',
  'timeout'
] as const
export type RemoveWorktreeReason = (typeof REMOVE_WORKTREE_REASONS)[number]

/** Die Zustände, in denen „Worktree entfernen …“ geht: nichts offen, nichts zum Aufräumen. */
const REMOVABLE: readonly WorktreeState['kind'][] = ['clean', 'ahead']

/**
 * „Worktree entfernen …“ anbieten (Q36): „sauber“ oder „n Commits voraus“ und
 * keine Session läuft darin. Offene Änderungen gehen im Zustand vor
 * (`worktreeState`); „zusammengeführt“ räumt „Aufräumen“ auf.
 */
export function removeOffered(state: WorktreeState | null | undefined, running: number): boolean {
  return !!state && REMOVABLE.includes(state.kind) && running === 0
}

/** Was der Hauptprozess unmittelbar vor dem ersten Schritt feststellt. */
export interface RemoveFacts {
  /** Der Zustand, frisch aus Ordner, `git status` und `rev-list --count`. */
  state: WorktreeState | null
  /** Läuft eine Session darin? */
  running: boolean
  /** Meldet Git ihn als gesperrt (ab 2.31)? */
  locked: boolean
  /** Hat Minimap ihn angelegt (und mit `--lock` gesperrt)? Nur dann löst sie seine Sperre. */
  own: boolean
}

/**
 * Warum nicht entfernt werden darf; `undefined`: darf. Wie beim Aufräumen alles
 * vor dem ersten Schritt; eine fremde Sperre löst Minimap nie (`locked`). Einen
 * fremd angelegten, ungesperrten Worktree entfernt sie, wie Git selbst.
 */
export function removeRefusal({ state, running, locked, own }: RemoveFacts): RemoveWorktreeReason | undefined {
  if (!removeOffered(state, 0)) return 'changed'
  if (running) return 'running'
  return locked && !own ? 'locked' : undefined
}
