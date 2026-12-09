/**
 * Wann Esc eine Ansicht verlässt. Gemeinsam für die Dateivorschau und die
 * Leseansicht. Was darüber liegt, nimmt Esc vorher: Die Ansicht hört über
 * `useWindowKey` und bekommt die Taste unter einem Overlay gar nicht (technik/137).
 */

/** `true`: Diese Ansicht verlässt sich. */
export function handlesEscape(event: { key: string; defaultPrevented: boolean }, active: boolean): boolean {
  return event.key === 'Escape' && !event.defaultPrevented && active
}

/** In der geteilten Ansicht schließt Esc nur diese Hälfte, sonst geht es zurück. */
export const leaveKind = (closesHalf: boolean): 'back' | 'close' => (closesHalf ? 'close' : 'back')
