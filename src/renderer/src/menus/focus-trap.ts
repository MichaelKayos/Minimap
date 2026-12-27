/** Was in einem Popup den Fokus nehmen kann, in der Reihenfolge des Dokuments. */
const FOCUSABLE = 'button:not(:disabled), [tabindex="0"]'

/**
 * Tab bleibt im Popup: Vom letzten Ziel geht es zum ersten und umgekehrt; liegt der Fokus
 * draußen oder auf dem Popup selbst, kommt er an den Rand, in dessen Richtung man geht.
 * Ohne Ziel bleibt der Fokus, wo er ist.
 */
export function trapTab(popup: HTMLElement | null | undefined, event: KeyboardEvent): void {
  const targets = [...(popup?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
  const first = targets[0]
  const last = targets.at(-1)
  if (!first || !last) return event.preventDefault()
  const [edge, other] = event.shiftKey ? [first, last] : [last, first]
  if (inside(popup, document.activeElement) && document.activeElement !== edge) return
  event.preventDefault()
  other.focus({ preventScroll: true })
}

/** Liegt der Fokus in einem Ziel des Popups, nicht auf dem Popup selbst? */
const inside = (popup: HTMLElement | null | undefined, active: Element | null): boolean =>
  active instanceof HTMLElement && popup?.contains(active) === true && active !== popup
