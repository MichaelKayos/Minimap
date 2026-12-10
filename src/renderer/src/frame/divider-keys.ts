import { minShare } from '../sessions/split-view'

/** Schrittweite der Pfeiltasten am Teiler, in Prozent. */
export const dividerStep = 3

/**
 * Wohin eine Taste den Teiler setzt (Anteil der linken Hälfte in Prozent), oder
 * `undefined`, wenn die Taste ihn nicht bewegt. Nebeneinander gelten links und
 * rechts, untereinander oben und unten; Home und End gehen an die Grenzen.
 * Wie weit er wirklich geht, begrenzt `split-view` (`resize`).
 */
export function dividerKeyTarget(key: string, vertical: boolean, left: number): number | undefined {
  const [decrease, increase] = vertical ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
  if (key === decrease) return left - dividerStep
  if (key === increase) return left + dividerStep
  if (key === 'Home') return minShare
  if (key === 'End') return 100 - minShare
  return undefined
}

/** Der Anteil in Prozent, an dem der Zeiger im Hauptbereich steht. */
export function dividerShareAt(
  pointer: { x: number; y: number },
  area: { left: number; top: number; width: number; height: number },
  vertical: boolean
): number {
  return (vertical ? (pointer.x - area.left) / area.width : (pointer.y - area.top) / area.height) * 100
}
