/**
 * Wann das Terminal einer Session oder Shell die Tastatur nimmt (infrastructure/24,
 * infrastructure/27). Reine Funktionen; wer fragt und
 * wann, bleibt in `useSessionTerminal` und `useShellTerminal`.
 */

/**
 * Ob eine verspätete Aktion noch ihrem ursprünglichen Feld und Versuch gehört
 * (`useTerminalIntent`): `changed` zählt jeden Wechsel sofort, auch wenn am Ende
 * wieder dasselbe Feld aktiv ist; `dispose` beendet alle Absichten. `capture`
 * merkt die Absicht von jetzt; mit `trackFocus` auch, wo der Fokus lag: Sie gilt
 * dann nur, solange er dort liegt oder inzwischen in `focusInside` steht (ein
 * Rechtsklick kann das gewählte Feld erst nach der Eingabe fokussieren).
 */
export function intentTracker(activeElement: () => Element | null) {
  let generation = 0
  let alive = true
  return {
    changed(): void {
      generation += 1
    },
    dispose(): void {
      alive = false
    },
    capture(trackFocus = false, focusInside?: { contains(other: Element | null): boolean }): () => boolean {
      const started = generation
      const focused = trackFocus ? activeElement() : undefined
      return () => {
        if (!alive || started !== generation) return false
        if (!trackFocus || activeElement() === focused) return true
        return focusInside?.contains(activeElement()) === true
      }
    }
  }
}

/** „Umbenennen“ und die Suche behalten die Tastatur: Das Terminal nimmt sie ihnen nicht. */
export function dialogKeepsKeys(kind: string | undefined): boolean {
  return kind === 'rename' || kind === 'rename-shell' || kind === 'app-search'
}

/** Was die Tastatur gerade woanders hält. */
interface FocusState {
  fullscreen: boolean
  /** In der geteilten Ansicht: Diese Hälfte ist die aktive. */
  hasKeys: boolean
  /**
   * Das Feld hält den Fokus selbst: bei einer Session die ersten Schritte im Vollbild, bei einer
   * Shell ihre Kopfzeile oder die Suche. Gefragt wird erst, wenn es darauf ankommt.
   */
  paneHolds: () => boolean
  /** Ein Dialog behält die Tastatur (`dialogKeepsKeys`). */
  dialogHolds: boolean
  pickerOpen: boolean
  covered: boolean
}

/**
 * Tastatur nur im Vollbild und in der geteilten Ansicht nur in der aktiven Hälfte, sonst gibt
 * das Terminal sie ab (`blur`). Halten das Feld (`paneHolds`), ein Dialog, die Auswahl beim
 * Ziehen oder ein Overlay sie, bleibt alles, wie es ist (`none`).
 */
export function focusStep(state: FocusState): 'blur' | 'focus' | 'none' {
  if (!state.fullscreen || !state.hasKeys) return 'blur'
  if (state.paneHolds()) return 'none'
  return state.dialogHolds || state.pickerOpen || state.covered ? 'none' : 'focus'
}

/**
 * Die Kopfzeile des Feldes behält die Tastatur; die Suche hält sie als Dialog (`holdsKeys`).
 * Die Aufbauschritte einer Session geben sie nach dem ersten Bild ab (`yieldsFrom`). Aus
 * `use-terminal-intent.ts` hierher gezogen (infrastructure/27); `active` ist das fokussierte Element.
 */
export function holdsFocus(
  pane: Element | null | undefined,
  yieldsFrom?: string,
  active: Element | null = document.activeElement
): boolean {
  if (!active) return false
  return pane?.contains(active) === true && (yieldsFrom === undefined || !active.closest(yieldsFrom))
}
