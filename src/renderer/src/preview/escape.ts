/**
 * Wann Esc eine Ansicht verlässt. Gemeinsam für die Dateivorschau und die
 * Leseansicht: Esc gehört zuerst dem, was darüber liegt.
 */

/**
 * `true`: Diese Ansicht verlässt sich. `blocked` wird nur gefragt, wenn es sonst
 * so weit käme (es kann das Dokument durchsuchen).
 */
export function handlesEscape(
  event: { key: string; defaultPrevented: boolean },
  active: boolean,
  blocked: () => boolean
): boolean {
  if (event.key !== 'Escape' || event.defaultPrevented || !active) return false
  return !blocked()
}

/** In der geteilten Ansicht schließt Esc nur diese Hälfte, sonst geht es zurück. */
export const leaveKind = (closesHalf: boolean): 'back' | 'close' => (closesHalf ? 'close' : 'back')
