/**
 * Wohin der Tooltip einer Session-Zeile kommt, ohne Oberfläche. `SessionTree.vue` misst und setzt nur.
 */

/** Abstand des Tooltips zur Zeile und zum Fensterrand. */
const TIP_GAP = 8
/** So breit ist der Tooltip höchstens. */
const TIP_WIDTH = 330

/** Rechts neben der Zeile, am Fensterrand zurückgenommen. */
export function tipSpot(row: { top: number; right: number }, windowWidth: number): { top: number; left: number } {
  const left = Math.min(row.right + TIP_GAP, windowWidth - TIP_WIDTH)
  return { top: row.top, left: Math.max(TIP_GAP, left) }
}

/** Nahe am unteren Rand rückt der Tooltip nach oben, statt abgeschnitten zu werden. */
export function tipTop(top: number, height: number, windowHeight: number): number {
  return Math.max(TIP_GAP, Math.min(top, windowHeight - height - TIP_GAP))
}
