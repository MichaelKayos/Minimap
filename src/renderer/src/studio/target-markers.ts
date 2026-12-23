import type { PageRect } from '../../../shared/browser-marking'
import type { TargetMatch, TargetWord } from '../../../shared/studio/reanchor'

export const targetWord = (match: TargetMatch): TargetWord =>
  match.state === 'attached' && match.hidden ? 'hidden' : match.state

/**
 * Wo der Marker einer Rückmeldung mit Zielen steht: an der Box des ersten
 * automatisch gefundenen, sichtbaren Ziels, in Dokumentkoordinaten. Vorschlag,
 * „mehrdeutig“, „Ziel fehlt“ und verborgene Ziele bekommen keinen (C05, S13).
 */
export function markerBoxes(byNote: ReadonlyMap<string, readonly TargetMatch[]>): ReadonlyMap<string, PageRect> {
  const boxes = new Map<string, PageRect>()
  for (const [id, matches] of byNote) {
    const box = matches.find((match) => targetWord(match) === 'attached')?.candidates[0]?.box
    if (box) boxes.set(id, box)
  }
  return boxes
}
