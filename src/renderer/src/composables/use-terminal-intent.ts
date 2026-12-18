import { nextTick, onScopeDispose, watch, type WatchSource } from 'vue'
import { intentTracker } from '../terminal/terminal-focus'
import type { Xterm } from './use-xterm'

/**
 * Eine verspätete Aktion gehört ihrem ursprünglichen Feld und Versuch.
 * Jeder Wechsel zählt sofort, auch wenn am Ende wieder dasselbe Feld aktiv ist.
 */
export function useTerminalIntent(sources: WatchSource<unknown>[]) {
  const tracker = intentTracker(() => document.activeElement)
  watch(sources, () => tracker.changed(), { flush: 'sync' })
  onScopeDispose(() => tracker.dispose())
  return (trackFocus = false, focusInside?: HTMLElement) => tracker.capture(trackFocus, focusInside)
}

/** Wartet den Umzug im Dokument ab und merkt beim Laden der Schrift den aktuellen Fokuswunsch. */
export function useTerminalFocus(sources: WatchSource<unknown>[], activate: () => void) {
  const intent = useTerminalIntent(sources)
  let whenReady = (): boolean => false
  async function afterMove(): Promise<void> {
    const stillWanted = intent(true)
    whenReady = stillWanted
    await nextTick()
    if (stillWanted()) activate()
  }
  watch(sources, () => void afterMove())
  function open(openLive: Xterm['openLive']): ReturnType<Xterm['openLive']> {
    whenReady = intent(true)
    return openLive(() => {
      if (whenReady()) activate()
    })
  }
  return { afterMove, open, intent }
}
