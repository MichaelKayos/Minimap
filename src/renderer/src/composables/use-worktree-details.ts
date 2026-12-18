import { onScopeDispose, ref, watch } from 'vue'
import type { LookSource } from '../../../shared/git/worktree-diff'
import { api } from '../app/api'
import { useGitCheckoutStore } from '../stores/git-checkout'
import { useWorktreeDetailsStore } from '../stores/worktree-details'
import { useWorktreesStore } from '../stores/worktrees'

/**
 * Wann sich an einem Worktree oder am Hauptordner etwas geändert hat, als Quellen
 * für `watch`: jede Meldung des Beobachters der Worktrees ist eine neue Liste, für
 * den Hauptordner meldet der Zustand des Checkouts (ADR 0017). Für Ansicht und Diff.
 */
export function useWorktreeReports() {
  const worktrees = useWorktreesStore()
  const checkout = useGitCheckoutStore()
  onScopeDispose(checkout.watch())
  return [() => worktrees.worktrees, () => checkout.checkout] as const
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
  watch(
    [() => shown().path, () => shown().hidden, ...useWorktreeReports()],
    ([path, hidden]) => {
      if (!hidden) void store.load(path)
    },
    { immediate: true }
  )
  onScopeDispose(store.clear)
}
