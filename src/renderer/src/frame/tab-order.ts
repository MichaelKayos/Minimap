/**
 * Umordnen und Rollen der Leiste der Tabs (app-rahmen/99, Plan `.scratch/app-rahmen/specs/tabs.md`, Entscheidung 12)
 * als reine Logik: die Lücke unter dem Zeiger beim Ziehen, die neue Stelle für `moveTab` und wie weit das Mausrad die
 * Reihe waagerecht rollt. Das Ziehen selbst ist `composables/use-tab-drag.ts`.
 */

/** Die Lücke unter dem Zeiger: so viele Tabs, wie mit ihrer Mitte links von ihm liegen (wie `slotAt` im Ribbon). */
export function tabSlotAt(x: number, boxes: readonly { left: number; width: number }[]): number {
  return boxes.filter(({ left, width }) => left + width / 2 < x).length
}

/**
 * Die Stelle für `moveTab`, wenn der Tab an `from` in die Lücke `slot` fällt; `undefined`, wo sich nichts änderte
 * (die Lücken direkt vor und hinter ihm).
 */
export function dropMove(from: number, slot: number): number | undefined {
  if (slot === from || slot === from + 1) return undefined
  return slot > from ? slot - 1 : slot
}

/** Ein Schritt des Mausrads in Zeilen (`deltaMode` 1) als Pixel. */
const LINE = 16

/**
 * Wie weit das Mausrad die Reihe waagerecht rollt: Das senkrechte Rad geht in die Breite. Waagerechtes Wischen auf
 * dem Touchpad rollt der Browser selbst (0).
 */
export function wheelShift(event: Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode'>): number {
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return 0
  return event.deltaMode === 1 ? event.deltaY * LINE : event.deltaY
}
