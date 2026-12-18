/**
 * Die zuletzt gemeldeten Worktrees je Beobachter (ein Fenster), mit den Pfaden
 * aus `git status`: für das Board (worktree-management/12) und den Wächter des
 * Autopilots (always-on-agents/04). `createWorktrees` in `worktree-watch.ts`
 * meldet hier, was die Beobachter sehen.
 */
import type { ViewWithChanges } from '../../shared/workflow/worktree-tickets'
import type { Disposable } from '../ports/disposable'

export function createWorktreeViews<Owner>() {
  const shown = new Map<Owner, { environmentPath: string; views: ViewWithChanges[] }>()
  /** Wer erfährt, dass sich die gemeldeten Worktrees einer Umgebung geändert haben. */
  const listeners = new Set<(environmentPath: string) => void>()

  return {
    /**
     * Die zuletzt gemeldeten Worktrees der Umgebung, aus allen ihren Fenstern, mit
     * den Pfaden, die `git status` darin nennt; leer ohne Fenster.
     */
    viewsOf(environmentPath: string): readonly ViewWithChanges[] {
      const seen = new Map<string, ViewWithChanges>()
      for (const entry of shown.values()) {
        if (entry.environmentPath !== environmentPath) continue
        for (const view of entry.views) if (!seen.has(view.path)) seen.set(view.path, view)
      }
      return [...seen.values()]
    },

    /** Hat ein Fenster die Worktrees der Umgebung schon gemeldet, auch eine leere Liste? Vorher sagt `viewsOf` nichts. */
    hasViews(environmentPath: string): boolean {
      return [...shown.values()].some((entry) => entry.environmentPath === environmentPath)
    },

    /** Der neue Stand eines Beobachters; `undefined`: Er beobachtet nicht mehr. */
    setViews(owner: Owner, environmentPath: string, views: ViewWithChanges[] | undefined): void {
      if (views) shown.set(owner, { environmentPath, views })
      else if (!shown.delete(owner)) return
      for (const listener of listeners) listener(environmentPath)
    },

    /** Meldet jede Änderung der Worktrees einer Umgebung, auch wenn ihr letztes Fenster sie nicht mehr beobachtet. */
    onViewsChanged(listener: (environmentPath: string) => void): Disposable {
      listeners.add(listener)
      return { dispose: () => listeners.delete(listener) }
    }
  }
}
