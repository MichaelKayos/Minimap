import { nextTick, onScopeDispose, watch, type WatchSource } from 'vue'
import type { Xterm } from './use-xterm'

/**
 * Eine verspätete Aktion gehört ihrem ursprünglichen Feld und Versuch.
 * Jeder Wechsel zählt sofort, auch wenn am Ende wieder dasselbe Feld aktiv ist.
 */
export function useTerminalIntent(sources: WatchSource<unknown>[]) {
  let generation = 0
  let alive = true
  watch(
    sources,
    () => {
      generation += 1
    },
    { flush: 'sync' }
  )
  onScopeDispose(() => {
    alive = false
  })
  return (trackFocus = false, focusInside?: HTMLElement) => {
    const started = generation
    const focused = trackFocus ? document.activeElement : undefined
    return () => {
      if (!alive || started !== generation) return false
      // Ein Rechtsklick kann das gewählte Feld erst nach der Eingabe fokussieren.
      if (!trackFocus || document.activeElement === focused) return true
      return focusInside?.contains(document.activeElement) === true
    }
  }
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

/**
 * Die Kopfzeile des Feldes und die Session-Suche behalten die Tastatur.
 * Die Aufbauschritte einer Session geben sie nach dem ersten Bild ab.
 */
export function holdsFocus(pane: Element | null | undefined, yieldsFrom?: string): boolean {
  const active = document.activeElement
  if (!active) return false
  if (active.closest('#sidebar-panel-sessions .search-field')) return true
  return pane?.contains(active) === true && (yieldsFrom === undefined || !active.closest(yieldsFrom))
}
