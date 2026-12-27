/**
 * Ordnen per Ziehen im Feature Backlog (workflow-board/61, Q104): wohin die
 * gezogene Karte rückt, während die Maus über einer anderen steht. Die Grenze ist
 * die Mitte der Karte darunter, so springt nichts hin und her.
 */
import { moved } from '../../../shared/workflow/priority-moves'

/**
 * Die neue Folge, wenn `from` über `over` gezogen wird (`lower`: in dessen
 * unterer Hälfte), sonst `undefined`: nach unten erst ab der Mitte der Karte
 * darunter, nach oben erst ab der Mitte der Karte darüber.
 */
export function draggedOver(list: readonly string[], from: string, over: string, lower: boolean): string[] | undefined {
  const at = list.indexOf(from)
  const to = list.indexOf(over)
  if (at < 0 || to < 0 || at === to) return undefined
  if ((at < to && !lower) || (at > to && lower)) return undefined
  return moved(list, from, to)
}
