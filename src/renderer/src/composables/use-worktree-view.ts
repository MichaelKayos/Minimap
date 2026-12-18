/**
 * Die Ansicht eines Worktrees aktuell halten (worktree-management/16), Teil der Kern-Erweiterung Worktrees
 * (erweiterungen/08); die Quellen der Meldungen teilt sie mit dem Diff des Kerns (`use-worktree-details.ts`).
 */
import { onScopeDispose, watch } from 'vue'
import { useWorktreeDetailsStore } from '../stores/worktree-details'
import { useWorktreeReports } from './use-worktree-details'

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
