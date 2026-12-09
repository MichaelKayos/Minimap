/** Schrittweite der Pfeiltasten am Teiler, in Prozent. */
export const dividerStep = 3

/**
 * Wohin eine Taste den Teiler setzt (seine Stelle in Prozent seiner Teilung),
 * oder `undefined`, wenn die Taste ihn nicht bewegt. Nebeneinander gelten links
 * und rechts, untereinander oben und unten; Home und End gehen an die Grenzen
 * `bounds` (die Mindestgröße beider Nachbarn, `split-view.ts`). Wie weit er
 * wirklich geht, begrenzt `setShare` in `layout.ts`.
 */
export function dividerKeyTarget(
  key: string,
  vertical: boolean,
  position: number,
  bounds: { low: number; high: number }
): number | undefined {
  const [decrease, increase] = vertical ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
  if (key === decrease) return position - dividerStep
  if (key === increase) return position + dividerStep
  if (key === 'Home') return bounds.low
  if (key === 'End') return bounds.high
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
