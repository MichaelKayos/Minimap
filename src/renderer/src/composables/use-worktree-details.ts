import { onScopeDispose, watch } from 'vue'
import { useGitCheckoutStore } from '../stores/git-checkout'
import { useWorktreeDetailsStore } from '../stores/worktree-details'
import { useWorktreesStore } from '../stores/worktrees'

/**
 * Hält die Ansicht eines Worktrees aktuell (worktree-management/16): liest beim
 * Öffnen und immer dann neu, wenn ein Beobachter eine Änderung meldet, nie in
 * einem eigenen Abstand. Für Worktrees meldet es der Beobachter der Worktrees
 * (jede Meldung ist eine neue Liste: neuer Commit, andere offene Dateien), für
 * den Hauptordner der Zustand des Checkouts (ADR 0017). Verborgen (Vollbild,
 * Seite) liest sie nicht; wieder sichtbar liest sie neu.
 */
export function useWorktreeDetails(shown: () => { path: string | null; hidden: boolean }): void {
  const store = useWorktreeDetailsStore()
  const worktrees = useWorktreesStore()
  const checkout = useGitCheckoutStore()
  const release = checkout.watch()
  watch(
    [() => shown().path, () => shown().hidden, () => worktrees.worktrees, () => checkout.checkout],
    ([path, hidden]) => {
      if (!hidden) void store.load(path)
    },
    { immediate: true }
  )
  onScopeDispose(() => {
    release()
    store.clear()
  })
}
