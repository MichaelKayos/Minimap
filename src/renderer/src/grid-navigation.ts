/**
 * Pfeiltasten im Raster: Von einer Kachel zur nächsten in Richtung der Taste,
 * Pos1 und Ende zur ersten und letzten. Reine Funktion über die Lage der
 * Kacheln, damit sie bei jeder Spaltenzahl gilt.
 */

export type GridKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End'

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

export function isGridKey(key: string): key is GridKey {
  return ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)
}

/**
 * Der Index der Kachel, zu der die Taste führt, oder `undefined`, wenn es in
 * dieser Richtung keine gibt. Links und rechts folgen der Lesefolge, auch über
 * das Zeilenende hinaus; oben und unten bleiben möglichst in der Spalte.
 */
export function nextTile(boxes: readonly Box[], from: number, key: GridKey): number | undefined {
  if (!boxes.length) return undefined
  if (key === 'Home') return 0
  if (key === 'End') return boxes.length - 1
  if (key === 'ArrowLeft') return from > 0 ? from - 1 : undefined
  if (key === 'ArrowRight') return from < boxes.length - 1 ? from + 1 : undefined
  const current = boxes[from]
  if (!current) return undefined
  const centre = current.left + current.width / 2
  const down = key === 'ArrowDown'
  let best: { index: number; rowGap: number; offset: number } | undefined
  boxes.forEach((box, index) => {
    // Eine andere Zeile hat eine andere Oberkante; ein Pixel Rundung zählt nicht.
    const rowGap = down ? box.top - current.top : current.top - box.top
    if (index === from || rowGap <= 1) return
    const offset = Math.abs(box.left + box.width / 2 - centre)
    // Erst die nächste Zeile, darin die Kachel, die der Spalte am nächsten liegt.
    if (!best || rowGap < best.rowGap - 1 || (Math.abs(rowGap - best.rowGap) <= 1 && offset < best.offset)) {
      best = { index, rowGap, offset }
    }
  })
  return best?.index
}

/**
 * Die Taste, mit der es im Raster weitergeht. Mit Alt, Strg, Cmd oder Umschalt
 * keine: Solche Kürzel gehören anderen.
 */
export function gridKeyOf(event: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): GridKey | undefined {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return undefined
  return isGridKey(event.key) ? event.key : undefined
}
