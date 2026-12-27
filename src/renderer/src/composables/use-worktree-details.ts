import { onScopeDispose, ref } from 'vue'
import type { LookSource } from '../../../shared/git/worktree-diff'
import { api } from '../app/api'
import { useGitCheckoutStore } from '../stores/git-checkout'
import { useRepositoryState } from './use-repository-state'

/**
 * Wann sich an einem Worktree oder am Hauptordner etwas geändert hat, als Quellen
 * für `watch`: jede Meldung des Beobachters der Worktrees ist eine neue Liste, für
 * den Hauptordner meldet der Zustand des Checkouts (ADR 0017). Für Ansicht und Diff.
 */
export function useWorktreeReports() {
  const { worktrees } = useRepositoryState()
  const checkout = useGitCheckoutStore()
  onScopeDispose(checkout.watch())
  return [() => worktrees.value, () => checkout.checkout] as const
}

/**
 * Zählt die Blicke, nach denen nichts anders war, für den Diff einer offenen Änderung:
 * Die Meldungen nennen ihre Datei, nicht deren Inhalt. Kommen nur, solange so ein Diff liest.
 */
export function useUnchangedLooks(worktree: string | null) {
  const wanted: LookSource = worktree === null ? 'checkout' : 'worktrees'
  const looks = ref(0)
  onScopeDispose(
    api.git.onLooked((source) => {
      if (source === wanted) looks.value++
    })
  )
  return looks
}
