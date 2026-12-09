/**
 * Der Verlauf der Ansichten eines Fensters (app-rahmen/30): Zurück und Vor in
 * der Titelzeile, wie in einem Browser. Reine Logik ohne Vue: Der Verlauf ist
 * ein unveränderlicher Stand, jede Funktion liefert den nächsten. Was die
 * Ansicht gerade zeigt und wie sie einen Eintrag wiederherstellt, wissen
 * `EnvironmentView.vue` und `stores/view-history.ts`.
 */
import type { Content, Half, Side, SplitView } from './split-view'

/** Woher eine Session im Vollbild kam: aus dem Board, das darunter bleibt. */
type Via = { kind: 'features'; epic?: string } | { kind: 'board'; feature: string; epic?: string }

/**
 * Eine Ansicht des Hauptbereichs. `open`: Session, Leseansicht oder Datei im
 * Vollbild, auch geteilt; `via` merkt sich das Board darunter, damit „◀“ dorthin
 * führt wie vorher.
 */
export type View =
  | { kind: 'grid' }
  | { kind: 'archive' }
  | { kind: 'ended' }
  | { kind: 'features'; epic?: string }
  | { kind: 'board'; feature: string; epic?: string }
  | {
      kind: 'open'
      primary: Content
      second?: { side: Side; content: Content; active: Half }
      via?: Via
    }

/** Wie viele Ansichten der Verlauf behält; die ältesten fallen heraus. */
export const MAX_ENTRIES = 50

export interface History {
  entries: readonly View[]
  /** Die Ansicht, die gerade zu sehen ist: ein Index in `entries`. */
  index: number
}

export const empty: History = { entries: [], index: -1 }

/** Zwei Ansichten sind gleich, wenn ihr Schlüssel gleich ist. */
export function viewKey(view: View): string {
  return JSON.stringify(view)
}

/** Ob die Ansicht noch zu zeigen ist: Die Session gibt es, die Datei auch. */
export type Resolves = (view: View) => boolean

/** Die Inhalte einer Ansicht, die auf etwas zeigen, das verschwinden kann. */
export function contentsOf(view: View): Content[] {
  if (view.kind !== 'open') return []
  return view.second ? [view.primary, view.second.content] : [view.primary]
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

/** Was die Umgebung über ihren Hauptbereich weiß; `viewOf` macht daraus die Ansicht. */
export interface ViewState {
  list: 'archive' | 'ended' | undefined
  workflowView: 'features' | 'board' | undefined
  feature: string | undefined
  /** Das geöffnete Epic (workflow-board/49): Die Seite des Epics und der Weg zurück aus einem Board gehören zur Ansicht. */
  epic?: string | undefined
  activeId: string | undefined
  readingId: string | undefined
  previewPath: string | undefined
  newSessionShown: boolean
  split: SplitView
}

/**
 * Die Ansicht, die der Hauptbereich gerade zeigt. `undefined`: etwas, das der
 * Verlauf nicht kennt, etwa die neue Session beim Start; dann bleibt der
 * letzte Eintrag, wie er ist.
 */
export function viewOf(state: ViewState): View | undefined {
  const epic = state.epic ? { epic: state.epic } : {}
  const via: Via | undefined =
    state.workflowView === 'board' && state.feature
      ? { kind: 'board', feature: state.feature, ...epic }
      : state.workflowView === 'features' ? { kind: 'features', ...epic } : undefined
  const primary: Content | undefined = state.activeId
    ? { kind: 'session', id: state.activeId, reading: false }
    : state.readingId
      ? { kind: 'session', id: state.readingId, reading: true }
      : state.previewPath ? { kind: 'file', path: state.previewPath } : undefined
  if (primary) {
    const { second } = state.split
    return {
      kind: 'open',
      primary,
      ...(second ? { second: { side: second.side, content: second.content, active: state.split.active } } : {}),
      ...(via ? { via } : {})
    }
  }
  if (state.newSessionShown) return undefined
  if (via) return via
  if (state.workflowView) return undefined
  return state.list ? { kind: state.list } : { kind: 'grid' }
}
