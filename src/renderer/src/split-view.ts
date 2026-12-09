/**
 * Wie der Hauptbereich die Anordnung zeichnet, solange es höchstens zwei Felder
 * nebeneinander gibt (bis app-rahmen/38): wo ein Feld liegt, wie breit es ist
 * und ob es das aktive ist. Reine Logik ohne Vue. Was sich an der Anordnung
 * ändert, sagen `next` in `main-view.ts` und `layout.ts`.
 */
import type { PaneId } from '../../shared/pane'
import { panes, type Layout } from './layout'
import type { Side } from './main-view'

export interface Drawing {
  /** Die Anordnung der offenen Ansicht, ohne keine. */
  layout: Layout | undefined
  /** Über dieser Randzone schwebt gerade etwas, das man zieht. Noch ist nichts geteilt. */
  hovering?: Side | undefined
}

const opposite = (side: Side): Side => (side === 'left' ? 'right' : 'left')

/** Ob die Anordnung zwei Felder nebeneinander hat. */
const isSplit = (layout: Layout | undefined): layout is Layout & { root: { kind: 'split' } } => layout?.root.kind === 'split'

/**
 * Wo ein Feld liegt: im Vollbild (`full`) oder in einer Hälfte. Ohne `pane` die
 * freie Stelle, über der beim Ziehen etwas schwebt. Ein unbekanntes Feld liegt nirgends.
 */
export function sideOf(drawing: Drawing, pane: PaneId | undefined): 'full' | Side | undefined {
  const { layout, hovering } = drawing
  if (pane === undefined) return isSplit(layout) ? undefined : hovering
  const order = layout ? panes(layout).map(({ id }) => id) : []
  if (!order.includes(pane)) return undefined
  if (isSplit(layout)) return order.indexOf(pane) === 0 ? 'left' : 'right'
  return hovering ? opposite(hovering) : 'full'
}

/** Wie breit die linke und die rechte Hälfte sind, in Prozent; ohne Teilung je die Hälfte. */
export function shares(drawing: Drawing): { left: number; right: number } {
  const root = drawing.layout?.root
  const left = root?.kind === 'split' ? root.shares[0]! : 50
  return { left, right: 100 - left }
}

/** Geteilt, und dieses Feld bekommt die Tastatur: Seine Kopfzeile ist hervorgehoben. */
export function isActivePane(drawing: Drawing, pane: PaneId | undefined): boolean {
  return isSplit(drawing.layout) && pane !== undefined && drawing.layout.active === pane
}

/**
 * Die Klassen eines Feldes im Hauptbereich: halbiert, wohin es rückt und ob es
 * das aktive ist. Das Feld im Vollbild ist schon halbiert, während man zieht.
 */
export function paneClass(drawing: Drawing, pane: PaneId | undefined): Record<'half' | 'at-left' | 'at-right' | 'current', boolean> {
  const side = sideOf(drawing, pane)
  return {
    half: side === 'left' || side === 'right',
    'at-left': side === 'left',
    'at-right': side === 'right',
    current: isActivePane(drawing, pane)
  }
}

/** Der Anteil eines Feldes am Hauptbereich als CSS-Variable; im Vollbild keiner. */
export function shareStyle(drawing: Drawing, pane: PaneId | undefined): Record<string, string> {
  const side = sideOf(drawing, pane)
  if (side === undefined || side === 'full') return {}
  return { '--main-share': `${shares(drawing)[side]}%` }
}
