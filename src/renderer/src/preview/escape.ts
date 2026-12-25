/**
 * Wann Esc eine Ansicht verlässt. Gemeinsam für die Dateivorschau und die
 * Leseansicht. Was darüber liegt, nimmt Esc vorher: Die Ansicht hört über
 * `useWindowKey` und bekommt die Taste unter einem Overlay gar nicht (user-interface/03).
 */

/** `true`: Diese Ansicht verlässt sich. */
export function handlesEscape(event: { key: string; defaultPrevented: boolean }, active: boolean): boolean {
  return event.key === 'Escape' && !event.defaultPrevented && active
}

/** In der geteilten Ansicht schließt Esc nur diese Hälfte, sonst geht es zurück. */
export const leaveKind = (closesPane: boolean): 'back' | 'close' => (closesPane ? 'close' : 'back')

/** Was Esc in einer Datei auslöst; FilePreview reicht `emit` und Stores herein. */
interface EscapeServices {
  back: () => void
  /** Verlässt die Lese-Fokusansicht; `true`, wenn sie offen war (`useDocumentFocusStore().exit`). */
  exitFocus: () => boolean
  /** Stellt ein vergrößertes Feld zurück; `true`, wenn eins vergrößert war (`useViewPanesStore().restore`). */
  restore: () => boolean
}

/**
 * Esc in einer Datei (infrastructure/24): Es schließt nie ein Feld (app-rahmen/41), sondern führt zurück
 * zum Raster; ein vergrößertes Feld oder die Fokusansicht stellt es zuerst wieder her
 * (app-rahmen/42). Auch wenn nur die Anordnung zurückgeht, gilt die Taste als genommen: Sonst
 * schlösse dieses Esc eine Rückfrage, die dabei erst aufgeht.
 */
export function leaveOnEscape(
  event: { key: string; defaultPrevented: boolean; preventDefault: () => void },
  active: boolean,
  services: EscapeServices
): void {
  if (!handlesEscape(event, active)) return
  event.preventDefault()
  if (!services.exitFocus() && !services.restore()) services.back()
}
