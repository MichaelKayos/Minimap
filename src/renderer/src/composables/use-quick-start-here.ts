/**
 * „Neue Session“ dort, wo man ist (worktree-management/05, 09): in der Ansicht
 * eines Worktrees in ihm, in der des Hauptordners ohne Worktree, im ganzen
 * Raster nach Schalter und Voreinstellung des Ordners. Für Karte, Menü, Kürzel
 * und den leeren Baum.
 */
import { NO_WORKTREE } from '../sessions/worktree-choice'
import { useViewStore } from '../stores/view'
import { useSettingsStore } from '../stores/settings'
import { useStartupStore } from '../stores/startup'
import { useNewSessionStore } from '../stores/new-session'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorktreesStore } from '../stores/worktrees'
import { useNativeQuickStartStore } from '../stores/native-quick-start'

/** Wo „Neue Session“ startet: im gezeigten Worktree, `NO_WORKTREE` im Hauptordner (Q29), leer im ganzen Raster. */
export const newSessionWorktreeOf = (shown: { path: string | null } | undefined): string | undefined =>
  shown && (shown.path ?? NO_WORKTREE)

/** `true`, wenn ein Worktree den Start übernimmt; sonst startet der Aufrufer wie bisher. */
export function useQuickStartHere(): () => boolean {
  const mainView = useViewStore()
  const worktrees = useWorktreesStore()
  const state = useWorkflowStateStore()
  const settings = useSettingsStore()
  const startup = useStartupStore()
  const sessions = useNewSessionStore()
  const native = useNativeQuickStartStore()
  return () => {
    const worktree = newSessionWorktreeOf(mainView.worktree)
    // Bei nativem Standard ohne Dialog rechts (M15, Ticket 58, D47); scheitert das Öffnen, kommt der Dialog.
    if (native.nativeInstance() && !startup.sessionBlock) {
      void native.start().then((done) => {
        if (!done) sessions.openDialog(worktree === undefined ? undefined : { name: '', prompt: '', worktree })
      })
      return true
    }
    if (settings.values.preferredSessionKind === 'native' || startup.sessionBlock) {
      sessions.openDialog(worktree === undefined ? undefined : { name: '', prompt: '', worktree })
      return true
    }
    return worktrees.quickStartIn(worktree, state.worktreeDefault)
  }
}
