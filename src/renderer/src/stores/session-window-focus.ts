import { nextTick } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { api } from '../app/api'
import { viewKey } from '../frame/view-history'
import { useViewStore } from './view'
import { useTerminalIntent } from '../composables/use-terminal-intent'

interface FocusIntent {
  sameView(): boolean
  sameFocus(): boolean
}

/** Die Prüfung im Hauptprozess ist noch kein Fokuswechsel. */
export function useSessionWindowFocus(removeLocal: (sessionId: SessionId) => void) {
  const view = useViewStore()
  const context = useTerminalIntent([() => viewKey(view.view)])
  let latest: FocusIntent | undefined

  function isCurrent(intent: FocusIntent): boolean {
    return latest === intent && intent.sameView() && intent.sameFocus()
  }

  function newFocusIntent(trackFocus = true, allowsBlur?: (focused: Element) => boolean): () => boolean {
    const focused = trackFocus ? document.activeElement : undefined
    const intent: FocusIntent = {
      sameView: context(),
      sameFocus() {
        // Ein Menü darf seinen eigenen Knopf beim Schließen aus dem Dokument nehmen.
        if (!focused?.isConnected) return true
        const active = document.activeElement
        return active === focused || (active === document.body && allowsBlur?.(focused) === true)
      }
    }
    latest = intent
    return () => isCurrent(intent)
  }

  /** Ein laufendes Attach darf keinen neu begonnenen Fensterwunsch verdrängen. */
  function guardFocusOrder(stillWanted: () => boolean): () => boolean {
    const known = latest
    return () => latest === known && stillWanted()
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
    const keep = !wanted && latest && isCurrent(latest) ? latest : undefined
    removeLocal(sessionId)
    if (!wanted) {
      // Das Ende des alten lokalen Felds ist keine neue Wahl gegen den laufenden Wunsch.
      if (keep && latest === keep) keep.sameView = context()
      return
    }
    const afterRemoval = newFocusIntent(false)
    await nextTick()
    if (afterRemoval()) await showElsewhere(sessionId)
  }

  return { newFocusIntent, guardFocusOrder, showElsewhere, leaveToOtherWindow }
}
