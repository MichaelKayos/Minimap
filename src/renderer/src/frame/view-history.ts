/**
 * Der Verlauf der Ansichten eines Fensters (app-rahmen/30): Zurück und Vor in
 * der Titelzeile, wie in einem Browser. Reine Logik ohne Vue: Der Verlauf ist
 * ein unveränderlicher Stand, jede Funktion liefert den nächsten. Die gezeigte
 * Ansicht hält `stores/view.ts`; Zurück und Vor setzen sie dort
 * (`use-view-history.ts`, user-interface/02).
 */
import {
  evenShares,
  layoutKey,
  panes,
  structureKey,
  withSharesOf,
  type Content,
  type Layout,
  type LayoutNode
} from './layout'
import type { BacklogPlace, CostScope, SimplePage, WorkflowTarget } from './pages'

/** Woher eine Session im Vollbild kam: aus dem Board, das darunter bleibt. */
type Via = ({ kind: 'features' } & BacklogPlace) | { kind: 'board'; feature: string; epic?: string }

/**
 * Eine Ansicht des Hauptbereichs. `open`: die Anordnung der Felder (`layout.ts`)
 * mit Sessions, Leseansichten oder Dateien und dem aktiven Feld, mit einem
 * Feld das Vollbild; im Verlauf ist sie ein Eintrag (app-rahmen/44); `via`
 * merkt sich das Board darunter, damit „◀“ dorthin führt wie vorher. `starting`: die neue Session ohne ID im Vollbild; der
 * Verlauf kennt sie nicht (`historyView`). `worktree`: die Sessions eines
 * Worktrees wie im Raster, `path` wie Git ihn nennt, `null` der Hauptordner
 * (worktree-management/09).
 */
export type View =
  | { kind: 'grid' }
  /** Eine Seite ohne Angaben, etwa das Archiv (`pages.ts`). */
  | { kind: SimplePage }
  | { kind: 'review'; path: string }
  /** Die Kosten (kosten/06): ohne `scope` die Übersicht des Ordners, sonst eine Seite aus kosten/07. */
  | { kind: 'costs'; scope?: CostScope }
  | ({ kind: 'workflows' } & WorkflowTarget)
  /** Die Sessions eines Worktrees statt des ganzen Rasters; `null` der Hauptordner (worktree-management/09). */
  | { kind: 'worktree'; path: string | null }
  /** Ein Arbeitsstand im Editor; ohne `id` die Übersicht des Bereichs (M15, Ticket 53). */
  | { kind: 'workContext'; id?: string }
  | ({ kind: 'features' } & BacklogPlace)
  | { kind: 'board'; feature: string; epic?: string }
  /** Mit `overlay` ein Overlay im losen Tab (`Overlay`): Schließen führt dorthin zurück, wo es geöffnet wurde. */
  | { kind: 'open'; layout: Layout; via?: Via; restoreShares?: true; overlay?: Overlay }
  | { kind: 'starting'; via?: Via }

/**
 * Woher ein Overlay kam (git-integration, app-rahmen/92): `under` war der Inhalt des losen Tabs davor, ohne ihn
 * entstand der lose Tab erst für das Overlay; `from` ist der Tab, der davor vorn stand.
 */
export interface Overlay {
  under?: View
  from?: number
}

/** Wie viele Ansichten der Verlauf behält; die ältesten fallen heraus. */
export const MAX_ENTRIES = 50

export interface ReadingPosition {
  source?: { anchor: number; head: number }
  path: string
  top: number
}

/** Nur der Verlauf merkt sich die Position. Die Anordnung bleibt davon unabhängig. */
export type ViewHistoryEntry = View & { reading?: ReadingPosition }

export interface History {
  entries: readonly ViewHistoryEntry[]
  /** Die Ansicht, die gerade zu sehen ist: ein Index in `entries`. */
  index: number
}

export const empty: History = { entries: [], index: -1 }

/**
 * Zwei Ansichten sind gleich, wenn ihr Schlüssel gleich ist. Bei einer
 * Anordnung zählen Inhalte, Teilungen und das aktive Feld, nicht die IDs der
 * Felder und nicht die Anteile der Teiler (`layoutKey`). Einen neuen Eintrag
 * gibt es nur, wenn sich mehr als das aktive Feld ändert (`push`).
 */
export function viewKey(view: View): string {
  return JSON.stringify(
    view.kind === 'open' ? { kind: view.kind, via: view.via, layout: layoutKey(view.layout) } : view
  )
}

/**
 * Der Schlüssel eines Eintrags (app-rahmen/44): wie `viewKey`, nur ohne das
 * aktive Feld. Ändert sich nur das aktive Feld, bleibt es derselbe Eintrag.
 */
function entryKey(view: View): string {
  return JSON.stringify(
    view.kind === 'open' ? { kind: view.kind, via: view.via, layout: structureKey(view.layout) } : view
  )
}

/** Beim Anwenden einer Vorlage zählen die Zielanteile, sonst bleiben sie eine Einstellung des Augenblicks. */
function sharesOf(node: LayoutNode): unknown {
  return node.kind === 'pane' ? null : [node.shares, node.children.map(sharesOf)]
}

function sameEntry(a: ViewHistoryEntry, b: ViewHistoryEntry): boolean {
  if (a.reading?.path !== b.reading?.path || a.reading?.top !== b.reading?.top) return false
  if (a.reading?.source?.anchor !== b.reading?.source?.anchor || a.reading?.source?.head !== b.reading?.source?.head)
    return false
  if (viewKey(a) !== viewKey(b)) return false
  if (a.kind !== 'open' || b.kind !== 'open' || !a.restoreShares || !b.restoreShares) return true
  return JSON.stringify(sharesOf(a.layout.root)) === JSON.stringify(sharesOf(b.layout.root))
}

export function exactHistoryView(view: View): View {
  return view.kind === 'open' ? { ...view, restoreShares: true } : view
}

/** Ob die Ansicht noch zu zeigen ist: Die Session gibt es, die Datei auch. */
export type Resolves = (view: View) => boolean

/** Die Inhalte einer Ansicht, die auf etwas zeigen, das verschwinden kann. */
export function contentsOf(view: View): Content[] {
  if (view.kind !== 'open') return []
  return panes(view.layout).flatMap((pane) => (pane.content ? [pane.content] : []))
}

/** Fehlende Dateien verlieren ihre Lesestelle. Fällt die Anordnung auf den nächsten
 * Verlaufseintrag zusammen, gilt dessen Lesestelle auch für den gemeinsamen Eintrag. */
export function restoredReading(history: History, view: View, direction: -1 | 1): ReadingPosition | undefined {
  const target = history.entries[history.index]
  if (!target) return undefined
  const reading = target.reading
  if (reading && contentsOf(view).some((item) => item.kind === 'file' && item.path === reading.path)) return reading
  if (viewKey(target) === viewKey(view)) return undefined
  const neighbor = history.entries[history.index + direction]
  if (!neighbor?.reading) return undefined
  const { reading: position, ...adjacent } = neighbor
  return sameEntry(adjacent, view) ? position : undefined
}

/**
 * Der aktuelle Eintrag zeigt jetzt `view`; das „Vor“ bleibt. Gleicht er danach
 * einem Nachbarn, etwa weil beim Wiederherstellen Inhalte wegfielen, bleibt
 * nur einer von beiden: Zurück und Vor zeigen immer etwas anderes.
 */
export function replaceCurrent(history: History, view: View): History {
  const { index } = history
  if (index < 0) return history
  const previous = history.entries[index]
  const next = previous?.kind === 'open' && previous.restoreShares ? exactHistoryView(view) : view
  const twin = (at: number): boolean => Math.abs(at - index) === 1 && sameEntry(history.entries[at]!, next)
  const entries = history.entries.flatMap((entry, at) => (at === index ? [next] : twin(at) ? [] : [entry]))
  return { entries, index: index > 0 && twin(index - 1) ? index - 1 : index }
}

/**
 * Eine neue Ansicht: Das „Vor“ entfällt. Dieselbe Ansicht noch einmal ändert
 * nichts. Wechselt in einer Anordnung nur das aktive Feld, gibt es keinen
 * neuen Eintrag: Der aktuelle merkt sich das neue (app-rahmen/44). Über `max`
 * Einträgen fallen die ältesten heraus.
 */
export function push(history: History, view: View, max = MAX_ENTRIES): History {
  const current = history.entries[history.index]
  if (current && viewKey(current) === viewKey(view)) return history
  if (current && entryKey(current) === entryKey(view)) {
    const focused =
      current.kind === 'open' && current.restoreShares && view.kind === 'open'
        ? { ...view, layout: withSharesOf(view.layout, current.layout) }
        : view
    return replaceCurrent(history, focused)
  }
  return append(history, view, max)
}

/** Vorlagenwechsel speichern beide Arbeitsstände, auch wenn nur die Anteile verschieden sind. */
export function pushWorkspace(history: History, before: View, after: View): History {
  const prior = exactHistoryView(before)
  const target = exactHistoryView(after)
  if (sameEntry(prior, target)) return history
  const anchored = history.index < 0 ? append(history, prior, MAX_ENTRIES) : replaceCurrent(history, prior)
  return append(anchored, target, MAX_ENTRIES)
}

/** Vor dem Wechsel die aktuelle Lesestelle vermerken, ohne den Vorwärtsverlauf anzutasten. */
export function remember(history: History, reading: ReadingPosition): History {
  const entries = history.entries.slice()
  entries[history.index] = { ...entries[history.index]!, reading }
  return { ...history, entries }
}

/** Ein bewusster Sprung trennt zwei Stellen desselben Dokuments oder zwei schon offene Felder. */
export function addJump(history: History): History {
  const current = history.entries[history.index]
  return current ? append(history, current, MAX_ENTRIES) : history
}

function append(history: History, view: View, max: number): History {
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
export const canForward = (history: History, resolves: Resolves): boolean =>
  reachable(history, 1, resolves) !== undefined

/**
 * Ein Schritt zurück (-1) oder vor (1). Einträge, die es nicht mehr gibt,
 * werden übersprungen. Gibt es keinen, bleibt alles, wie es ist (`undefined`).
 */
export function go(
  history: History,
  step: -1 | 1,
  resolves: Resolves
): { history: History; view: ViewHistoryEntry } | undefined {
  const index = reachable(history, step, resolves)
  if (index === undefined) return undefined
  return { history: { ...history, index }, view: history.entries[index]! }
}

/**
 * Die Ansicht, wie der Verlauf sie sich merkt. `undefined`: etwas, das der
 * Verlauf nicht kennt, etwa die neue Session beim Start; dann bleibt der
 * letzte Eintrag, wie er ist. Die Anteile der Teiler merkt er sich nicht: Eine
 * wiederhergestellte Teilung beginnt in der Mitte (der Reducer `tab-view.ts` behält die
 * Anteile, wenn schon dieselbe Teilung offen ist). Ein Workspace-Wechsel legt
 * ausdrücklich Einträge mit exakten Anteilen an.
 */
export function historyView(view: View): View | undefined {
  if (view.kind === 'starting') return undefined
  return view.kind === 'open' && !view.restoreShares ? { ...view, layout: evenShares(view.layout) } : view
}
