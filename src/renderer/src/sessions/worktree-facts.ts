/**
 * Was Kachel (`SessionTile.vue`) und Kopfzeile (`SessionHeader.vue`) über den
 * Worktree einer Session sagen (worktree-management/08): auf der Kachel nur den
 * Namen, in der Kopfzeile dazu Zustand als Wort und Branch. Reine Funktionen;
 * die Texte kommen in der Sprache der App.
 */
import { worktreeName, type WorktreeState, type WorktreeView } from '../../../shared/git/worktrees'
import type { Session } from '../../../shared/session'
import { m } from '../composables/use-i18n'

/** Der Zustand als Wort; leer, solange er nicht feststeht. */
export function worktreeStateWord(state: WorktreeState | null | undefined): string {
  const words = m().environment.worktree.states
  if (!state) return ''
  return state.kind === 'ahead' ? words.ahead(state.commits) : words[state.kind]
}

/** Der Worktree einer Session, wie die Kopfzeile ihn zeigt; `undefined` im Hauptordner und ohne Git. */
export function sessionWorktree(
  session: Pick<Session, 'worktree'> | undefined,
  worktrees: readonly WorktreeView[]
): { name: string; state: string; branch: string } | undefined {
  const path = session?.worktree
  if (!path) return undefined
  const known = worktrees.find((worktree) => worktree.path === path)
  return { name: worktreeName(path), state: worktreeStateWord(known?.state), branch: known?.branch ?? '' }
}
