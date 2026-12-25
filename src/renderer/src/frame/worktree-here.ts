// Wo man im Hauptbereich gerade ist, bezogen auf Worktrees (worktree-management/30), aus `main-view.ts` gelöst,
// damit der Reducer unter der Grenze der Zeilen bleibt.
import { worktreeDiffOf } from './content-queries'
import { activePaneOf } from './view-reducer'
import type { View } from './view-history'

/**
 * Der Worktree der Übersicht (`null` der Hauptordner), auch wenn ein Overlay über ihr
 * liegt: So bleibt sie dahinter stehen, mit Listen, Filter und Fokus (worktree-management/30).
 */
export function overviewWorktreeOf(view: View): { path: string | null } | undefined {
  const shown = (view.kind === 'open' && view.overlay?.under) || view
  return shown.kind === 'worktree' ? { path: shown.path } : undefined
}

/**
 * Der Worktree, in dem man gerade ist (`null` der Hauptordner): seine Ansicht oder der Diff
 * einer ihrer Dateien darüber. Dort starten „Neue Session“ und „Neues Terminal“, und der
 * Reiter markiert ihn; über jedem anderen Overlay und im Feld der Anordnung keiner.
 */
export function worktreeHereOf(view: View): { path: string | null } | undefined {
  const here = view.kind === 'worktree' || !!worktreeDiffOf(activePaneOf(view)?.content)
  return here ? overviewWorktreeOf(view) : undefined
}
