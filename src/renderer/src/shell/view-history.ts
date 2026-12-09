/**
 * Der Verlauf der Ansichten eines Fensters (app-rahmen/30): Zurück und Vor in
 * der Titelzeile, wie in einem Browser. Reine Logik ohne Vue: Der Verlauf ist
 * ein unveränderlicher Stand, jede Funktion liefert den nächsten. Die gezeigte
 * Ansicht hält `stores/view.ts`; Zurück und Vor setzen sie dort
 * (`use-view-history.ts`, technik/136).
 */
import { evenShares, layoutKey, panes, type Content, type Layout } from './layout'

/** Woher eine Session im Vollbild kam: aus dem Board, das darunter bleibt. */
type Via = { kind: 'features'; epic?: string } | { kind: 'board'; feature: string; epic?: string }

/**
 * Eine Ansicht des Hauptbereichs. `open`: die Anordnung der Felder (`layout.ts`)
 * mit Sessions, Leseansichten oder Dateien, mit einem Feld das Vollbild; `via`
 * merkt sich das Board darunter, damit „◀“ dorthin führt wie vorher. `starting`: die neue Session ohne ID im Vollbild; der
 * Verlauf kennt sie nicht (`historyView`).
 */
export type View =
  | { kind: 'grid' }
  | { kind: 'archive' }
  | { kind: 'ended' }
  | { kind: 'features'; epic?: string }
  | { kind: 'board'; feature: string; epic?: string }
  | { kind: 'open'; layout: Layout; via?: Via }
  | { kind: 'starting'; via?: Via }

/** Wie viele Ansichten der Verlauf behält; die ältesten fallen heraus. */
export const MAX_ENTRIES = 50

export interface History {
  entries: readonly View[]
  /** Die Ansicht, die gerade zu sehen ist: ein Index in `entries`. */
  index: number
}

export const empty: History = { entries: [], index: -1 }

/**
 * Zwei Ansichten sind gleich, wenn ihr Schlüssel gleich ist. Bei einer
 * Anordnung zählen Inhalte, Teilungen und das aktive Feld, nicht die IDs der
 * Felder und nicht die Anteile der Teiler (`layoutKey`).
 */
export function viewKey(view: View): string {
  return JSON.stringify(view.kind === 'open' ? { ...view, layout: layoutKey(view.layout) } : view)
}

/** Ob die Ansicht noch zu zeigen ist: Die Session gibt es, die Datei auch. */
export type Resolves = (view: View) => boolean

/** Die Inhalte einer Ansicht, die auf etwas zeigen, das verschwinden kann. */
export function contentsOf(view: View): Content[] {
  if (view.kind !== 'open') return []
  return panes(view.layout).flatMap((pane) => (pane.content ? [pane.content] : []))
}

/**
 * Eine neue Ansicht: Das „Vor“ entfällt. Dieselbe Ansicht noch einmal ändert
 * nichts. Über `max` Einträgen fallen die ältesten heraus.
 */
export function push(history: History, view: View, max = MAX_ENTRIES): History {
  const current = history.entries[history.index]
  if (current && viewKey(current) === viewKey(view)) return history
  const kept = [...history.entries.slice(0, history.index + 1), view]
  const entries = kept.slice(Math.max(0, kept.length - max))
  return { entries, index: entries.length - 1 }
}

/** Der nächste Index in Richtung `step` (-1 zurück, 1 vor), den es noch gibt, oder `undefined`. */
function reachable(history: History, step: -1 | 1, resolves: Resolves): number | undefined {
  for (let at = history.index + step; at >= 0 && at < history.entries.length; at += step) {
    if (resolves(history.entries[at]!)) return at
  }
  return undefined
}

export const canBack = (history: History, resolves: Resolves): boolean => reachable(history, -1, resolves) !== undefined
export const canForward = (history: History, resolves: Resolves): boolean => reachable(history, 1, resolves) !== undefined

/**
 * Ein Schritt zurück (-1) oder vor (1). Einträge, die es nicht mehr gibt,
 * werden übersprungen. Gibt es keinen, bleibt alles, wie es ist (`undefined`).
 */
export function go(
  history: History,
  step: -1 | 1,
  resolves: Resolves
): { history: History; view: View } | undefined {
  const index = reachable(history, step, resolves)
  if (index === undefined) return undefined
  return { history: { ...history, index }, view: history.entries[index]! }
}

/**
 * Die Ansicht, wie der Verlauf sie sich merkt. `undefined`: etwas, das der
 * Verlauf nicht kennt, etwa die neue Session beim Start; dann bleibt der
 * letzte Eintrag, wie er ist. Die Anteile der Teiler merkt er sich nicht: Eine
 * wiederhergestellte Teilung beginnt in der Mitte (`stores/view.ts` behält die
 * Anteile, wenn schon dieselbe Teilung offen ist).
 */
export function historyView(view: View): View | undefined {
  if (view.kind === 'starting') return undefined
  return view.kind === 'open' ? { ...view, layout: evenShares(view.layout) } : view
}
