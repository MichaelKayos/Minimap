import { nextTick } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { api } from '../app/api'
import { viewKey } from '../frame/view-history'
import { useViewStore } from './view'
import { latest } from '../util/latest'
import { useTerminalIntent } from '../composables/use-terminal-intent'

/** Die Prüfung im Hauptprozess ist noch kein Fokuswechsel. */
export function useSessionWindowFocus(removeLocal: (sessionId: SessionId) => void) {
  const view = useViewStore()
  const newOrder = latest()
  const context = useTerminalIntent([() => viewKey(view.view)])

  function newFocusIntent(trackFocus = true): () => boolean {
    const newest = newOrder()
    const sameView = context()
    const focused = trackFocus ? document.activeElement : undefined
    // Ein Menü darf seinen eigenen Knopf beim Schließen aus dem Dokument nehmen.
    return () => newest() && sameView() && (!focused?.isConnected || focused === document.activeElement)
  }

  async function showElsewhere(
    sessionId: SessionId,
    stillWanted = newFocusIntent(),
    includeResuming = false
  ): Promise<'shown' | 'unavailable' | 'obsolete'> {
    if (!stillWanted()) return 'obsolete'
    const prepared = await api.terminal.showElsewhere(
      includeResuming ? { sessionId, includeResuming: true } : sessionId
    )
    if (!stillWanted()) return 'obsolete'
    if (prepared && (await api.terminal.focusElsewhere(prepared.permit))) return 'shown'
    return stillWanted() ? 'unavailable' : 'obsolete'
  }

  /** Nach einem fremden Attach ist der gewünschte Stand erst nach dem Abbau des lokalen Felds erreicht. */
  async function leaveToOtherWindow(sessionId: SessionId, stillWanted = (): boolean => true): Promise<void> {
    const wanted = view.hasKeys(sessionId) && stillWanted()
    removeLocal(sessionId)
    if (!wanted) return
    const afterRemoval = newFocusIntent(false)
    await nextTick()
    if (afterRemoval()) await showElsewhere(sessionId)
  }

  return { newFocusIntent, showElsewhere, leaveToOtherWindow }
}
