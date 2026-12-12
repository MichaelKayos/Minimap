/**
 * Rückfall für Menüs und Popover an einem Knopf ohne CSS Anchor Positioning
 * (Safari vor 27, WebKitGTK): `anchor()` und `anchor-name` gelten nur mit
 * Unterstützung, sonst setzt dieser Helfer die Position in px. Mit Unterstützung
 * bleibt sie dem CSS überlassen. Jede Stelle, die `anchor()` nutzt, ruft ihn auf
 * (`tests/lint/anker-mit-rueckfall.test.ts` prüft das).
 */

/** Abstand zwischen Knopf und Menü, wie `margin` im CSS. */
const GAP = 4

interface AnchorPlacement {
  /** Bündig mit der linken oder der rechten Kante des Knopfs. */
  align: 'start' | 'end'
  /** Versatz der Kante nach außen in px (das Statusmenü rückt 6px nach links). */
  inset?: number
}

/** Kennt der Browser `anchor-name`? */
function supportsAnchorPositioning(): boolean {
  return CSS.supports('anchor-name', '--a')
}

/**
 * Setzt `box` ohne Anker unter `anchor`, oder darüber, wenn unten kein Platz ist.
 * `box` ist `position: fixed`, so dass die Werte sich auf das Fenster beziehen.
 */
export function placeWithoutAnchor(
  box: HTMLElement | null | undefined,
  anchor: HTMLElement | null | undefined,
  placement: AnchorPlacement
): void {
  if (supportsAnchorPositioning()) return
  const anchorRect = anchor?.getBoundingClientRect()
  if (!box || !anchorRect) return
  const { height, width } = box.getBoundingClientRect()
  const below = anchorRect.bottom + GAP
  const above = anchorRect.top - GAP - height
  const fitsBelow = below + height <= window.innerHeight
  const viewportWidth = document.documentElement.clientWidth
  box.classList.add('anchor-fallback')
  box.style.top = `${fitsBelow || above < 0 ? below : above}px`
  if (placement.align === 'end') {
    box.style.right = `${viewportWidth - anchorRect.right}px`
    return
  }
  const left = anchorRect.left - (placement.inset ?? 0)
  box.style.left = `${Math.max(0, Math.min(left, viewportWidth - width))}px`
}
