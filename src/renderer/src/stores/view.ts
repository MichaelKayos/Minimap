import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { paneIdOf, type PaneId } from '../../../shared/pane'
import {
  adoptIds,
  close as closePaneOf,
  followSession,
  neighbour,
  paneById,
  replace as replacePane,
  paneOfFile as findFilePane,
  paneOfSession as findSessionPane,
  panes as panesOf,
  setShare,
  setShares,
  withSharesOf,
  type Content,
  type Edge,
  type Layout,
  type LayoutNode,
  type NodePath
} from '../shell/layout'
import { fromStored, refresh, storedPaneCount, type Resolve } from '../shell/layout-memory'
import type { StoredLayout } from '../../../shared/contract/stored-layout'
import { activePaneOf, fileOf, layoutOf, next, readingOf, terminalOf, viaOf, type ViewEvent } from '../shell/main-view'
import type { View } from '../shell/view-history'
import { sideFor } from '../sessions/split-view'

/** Wohin beim Ziehen etwas fiele: an die Seite eines Feldes oder an den äußeren Rand (`root`). */
export interface DropTarget {
  pane: PaneId | 'root'
  edge: Edge
}

/**
 * Was der Hauptbereich zeigt (technik/136): die eine `View` dieses Fensters.
 * Alles andere liest sie hier ab; ändern geht über `dispatch` (`main-view.ts`)
 * oder, bei Zurück und Vor, über `set`. Eine offene Ansicht ist eine Anordnung
 * von Feldern (`layout.ts`); die IDs neuer Felder zählt dieser Store hoch.
 */
export const useViewStore = defineStore('view', () => {
  const view = shallowRef<View>({ kind: 'grid' })
  /** Über dieser Randzone schwebt gerade etwas, das man zieht. Noch ist nichts geteilt. */
  const hovering = ref<DropTarget>()
  /**
   * Ein Teiler wird gerade gezogen. Solange passen die Terminals ihre Größe nur
   * gedrosselt an, damit die PTY nicht bei jedem Pixel eine neue bekommt.
   */
  const dividerMoving = ref(false)
  /**
   * Das Feld, das den ganzen Hauptbereich füllt (app-rahmen/42). Nur die Oberfläche
   * des Fensters: nicht in `View`, also weder im Verlauf noch in `layouts.json`.
   */
  const maximized = ref<PaneId>()
  /**
   * Die Anordnung, solange Raster, Liste oder Board sie verdecken (app-rahmen/43):
   * Zurück zum Raster gibt sie nicht auf. Ihre Felder bleiben im Fenster, mit
   * Terminals, Dateien samt ungespeicherten Änderungen und Canvas, und kommen
   * über „Anordnung öffnen“, eine Kachel oder den Explorer zurück. Nicht in
   * `View`, also nicht im Verlauf. Es gibt höchstens eine Anordnung: gezeigt
   * (`layout`) oder behalten (`parked`).
   */
  const parked = shallowRef<Layout>()
  /** Wie groß der Hauptbereich zuletzt war (`LayoutArea.vue`); 0 × 0, bis er gemessen ist. */
  const viewport = shallowRef({ width: 0, height: 0 })
  /**
   * Zählt jedes Wiederherstellen durch Zurück und Vor (app-rahmen/44): Danach
   * rollt der Hauptbereich das aktive Feld ins Bild, auch wenn es dieselbe ID hat.
   */
  const restorations = ref(0)
  /** Wie viele Feld-IDs dieses Fensters schon vergeben hat: Keine kommt zweimal. */
  let paneCount = 0

  function apply(after: View): void {
    view.value = after
    // Zeigt der Hauptbereich eine Anordnung, ist es die einzige.
    if (after.kind === 'open') parked.value = undefined
    // Nur das aktive Feld bleibt vergrößert; ist es weg oder wechselt die Tastatur, endet das Vergrößern.
    const layout = layoutOf(after)
    if (maximized.value !== undefined && (!layout || layout.active !== maximized.value)) maximized.value = undefined
  }

  /**
   * Zurück und Vor setzen die Ansicht (app-rahmen/44). Eine Anordnung aus dem
   * Verlauf wird die Anordnung des Fensters: Was darin schon in einem Feld
   * steht, gezeigt oder behalten, bleibt in diesem Feld (`adoptIds`), alles
   * andere bekommt ein neues. Ist schon dieselbe Teilung da, behält sie ihre
   * Anteile; sonst stehen die Teiler in der Mitte. Führt der Schritt zu Raster,
   * Liste oder Board, bleibt die gezeigte Anordnung behalten wie bei Zurück zum
   * Raster. Das Vergrößern endet.
   */
  function set(after: View): void {
    maximized.value = undefined
    if (after.kind !== 'open') {
      if (layout.value) parked.value = layout.value
      apply(after)
      return
    }
    const before = arrangement.value
    const adopted = adoptIds(after.layout, before, () => paneIdOf(++paneCount))
    apply({ ...after, layout: before ? withSharesOf(adopted, before) : adopted })
    restorations.value += 1
  }

  function dispatch(event: ViewEvent): void {
    // Auch die behaltene Anordnung folgt einer Session auf ihre neue ID.
    if (event.type === 'follow' && parked.value) parked.value = followSession(parked.value, event.from, event.to)
    // Ebenso Ersetzen und Schließen, etwa wenn eine neue Session ihr Feld bekommt, während das Raster vorn liegt (terminal/35).
    if (event.type === 'replace' && parked.value) parked.value = replacePane(parked.value, event.pane, event.content)
    if (event.type === 'close' && parked.value) parked.value = closePaneOf(parked.value, event.pane) ?? parked.value
    // Was ein Feld zeigen soll, kommt in die behaltene Anordnung, statt eine neue anzufangen.
    const shows = event.type === 'show' || event.type === 'open'
    if (shows && parked.value && !layoutOf(view.value)) unpark()
    // Teilen, Schließen und jeder Wechsel der Ansicht stellen zuerst die Anordnung wieder her.
    if (!shows && event.type !== 'replace' && event.type !== 'follow' && event.type !== 'activate')
      maximized.value = undefined
    const after = next(view.value, event, paneIdOf(paneCount + 1))
    if (after === view.value) return
    paneCount += 1
    apply(after)
  }

  /** Die Anordnung der offenen Ansicht. */
  const layout = computed(() => layoutOf(view.value))
  /** Die Anordnung des Fensters, gezeigt oder behalten. */
  const arrangement = computed(() => layout.value ?? parked.value)
  /** Die Felder der Anordnung des Fensters, auch wenn sie gerade nicht zu sehen ist. */
  const arrangementPanes = computed(() => (arrangement.value ? panesOf(arrangement.value) : []))
  /** Die Sessions in der Anordnung des Fensters: Ihre Kacheln zeigen „in der Anordnung“. */
  const sessionsInArrangement = computed(
    () => new Set(arrangementPanes.value.flatMap(({ content }) => (content?.kind === 'session' ? content.id : [])))
  )

  /**
   * Zurück zum Raster (app-rahmen/43): Die Anordnung geht aus dem Bild, bleibt
   * aber, wie sie ist; ein Board darunter kommt wieder nach vorn. Das Vergrößern
   * endet. Ohne Anordnung geschieht nichts.
   */
  function park(): void {
    const now = view.value
    if (now.kind !== 'open') return
    maximized.value = undefined
    view.value = next(now, { type: 'leave' }, paneIdOf(paneCount + 1))
    parked.value = now.layout
  }

  /** „Anordnung öffnen“: Die behaltene Anordnung kommt unverändert zurück, mit dem zuletzt aktiven Feld. */
  function unpark(): void {
    const kept = parked.value
    if (kept && !layoutOf(view.value)) dispatch({ type: 'arrange', layout: kept })
  }

  /** Die behaltene Anordnung auf dem Stand von heute (`refresh`): Was es nicht mehr gibt, fällt weg. */
  function refreshParked(resolve: Resolve): void {
    if (parked.value) parked.value = refresh(parked.value, resolve)
  }

  /**
   * Die gemerkte Anordnung der Umgebung steht bereit (`layouts.json`), mit neuen
   * IDs. Hat das Fenster inzwischen schon eine, bleibt es bei der.
   */
  function offerRemembered(stored: StoredLayout, resolve: Resolve): void {
    if (arrangement.value) return
    const restored = fromStored(stored, paneCount + 1, resolve)
    paneCount += storedPaneCount(stored)
    parked.value = restored
  }
  /** Alle Felder in Lesereihenfolge; ohne Anordnung keins. */
  const panes = computed(() => (layout.value ? panesOf(layout.value) : []))
  /** Das Feld mit der Tastatur. */
  const activePane = computed<PaneId | undefined>(() => layout.value?.active)
  /** Das aktive Feld mit seinem Inhalt. */
  const active = computed(() => activePaneOf(view.value))
  /** Mehr als ein Feld: Jedes hat ein ✕, das aktive ist hervorgehoben. */
  const isSplit = computed(() => panes.value.length > 1)
  /** Die Session im Terminal des aktiven Feldes. */
  const activeTerminal = computed(() => terminalOf(active.value?.content))
  /** Die Session in der Leseansicht des aktiven Feldes. */
  const activeReading = computed(() => readingOf(active.value?.content))
  /** Die Datei im aktiven Feld, relativ zur Umgebung. */
  const activeFile = computed(() => fileOf(active.value?.content))
  /** Die Sessions, deren Terminal in einem Feld steht. */
  const terminalIds = computed(() => panes.value.flatMap(({ content }) => terminalOf(content) ?? []))
  /** Der Hauptbereich zeigt die neue Session, die noch keine ID hat. */
  const newSessionShown = computed(() => view.value.kind === 'starting')
  /** Statt des Rasters die archivierten oder die beendeten Sessions. */
  const list = computed(() =>
    view.value.kind === 'archive' || view.value.kind === 'ended' ? view.value.kind : undefined
  )
  /** Features oder Board, auch unter einem Vollbild. */
  const workflowView = computed(() => viaOf(view.value)?.kind)
  /** Das geöffnete Epic (workflow-board/49): in der Übersicht seine Seite, im Board der Rückweg dorthin. */
  const epic = computed(() => viaOf(view.value)?.epic)

  /** Was das Feld zeigt. */
  function contentOf(pane: PaneId | undefined): Content | undefined {
    return pane === undefined || !layout.value ? undefined : paneById(layout.value, pane)?.content
  }

  /** Das Feld mit der Session, als Terminal oder Leseansicht. */
  function paneOfSession(sessionId: string): PaneId | undefined {
    return layout.value && findSessionPane(layout.value, sessionId)?.id
  }

  /** Das Feld mit der Datei, relativ zur Umgebung. */
  function paneOfFile(path: string): PaneId | undefined {
    return layout.value && findFilePane(layout.value, path)?.id
  }

  /** Die Sessions, die in einem Feld stehen, als Terminal oder Leseansicht: Sie lassen sich nicht noch einmal öffnen. */
  const sessionsInPanes = computed(
    () => new Set(panes.value.flatMap(({ content }) => (content?.kind === 'session' ? content.id : [])))
  )
  /** Die Dateien, die in einem Feld stehen. */
  const filesInPanes = computed(
    () => new Set(panes.value.flatMap(({ content }) => (content?.kind === 'file' ? content.path : [])))
  )

  /** Das Feld mit dem Terminal der Session. */
  function paneOfTerminal(sessionId: string): PaneId | undefined {
    return panes.value.find(({ content }) => terminalOf(content) === sessionId)?.id
  }

  /** Ob das Terminal der Session die Tastatur bekommt: wenn es im aktiven Feld steht. */
  function hasKeys(sessionId: string): boolean {
    const pane = paneOfTerminal(sessionId)
    return pane !== undefined && pane === activePane.value
  }

  /** Das aktive Feld füllt den Hauptbereich, oder die Anordnung ist wieder da. Mit nur einem Feld geschieht nichts. */
  function toggleMaximized(pane: PaneId | undefined = activePane.value): void {
    if (maximized.value !== undefined) maximized.value = undefined
    else if (isSplit.value && pane !== undefined) {
      activate(pane)
      maximized.value = pane
    }
  }

  /** Stellt die Anordnung wieder her; `true`, wenn etwas vergrößert war (für Esc). */
  function restore(): boolean {
    const was = maximized.value !== undefined
    maximized.value = undefined
    return was
  }

  /** Ein Klick in ein Feld macht es aktiv. Ohne Feld geschieht nichts. */
  function activate(pane: PaneId | undefined): void {
    if (pane !== undefined) dispatch({ type: 'activate', pane })
  }

  /**
   * Das Nachbarfeld in Richtung `edge` wird aktiv (app-rahmen/41). Ohne Nachbarn
   * geschieht nichts. Ein vergrößertes Feld stellt dabei die Anordnung wieder her:
   * Das Vergrößern endet, sobald ein anderes Feld aktiv wird (`apply`).
   */
  function activateNeighbour(edge: Edge): void {
    const now = layout.value
    const next = now && neighbour(now, now.active, edge)
    if (next !== undefined) activate(next)
  }

  /** Die Anordnung ändert sich ohne neues Feld, etwa am Teiler. */
  function changeLayout(change: (layout: Layout) => Layout): void {
    const now = view.value
    if (now.kind !== 'open') return
    const after = change(now.layout)
    if (after !== now.layout) view.value = { ...now, layout: after }
  }

  /**
   * Der Teiler `index` der Teilung unter `path` steht jetzt bei `position`
   * Prozent ihrer Größe; kein Kind wird kleiner als `min` Prozent.
   */
  function moveDivider(path: NodePath, index: number, position: number, min: (node: LayoutNode) => number): void {
    changeLayout((now) => setShare(now, path, index, position, min))
  }

  /** Die Teilung unter `path` übernimmt die gezeichneten Anteile, bevor ein Teiler sie ändert. */
  function takeShares(path: NodePath, shares: readonly number[]): void {
    changeLayout((now) => setShares(now, path, shares))
  }

  function setDividerMoving(moving: boolean): void {
    dividerMoving.value = moving
  }

  /** Der Hauptbereich hat seine Größe gemessen. */
  function measured(size: { width: number; height: number }): void {
    viewport.value = size
  }

  /**
   * Öffnet `content` ohne zu ersetzen (terminal/35): ein neues Feld rechts neben
   * dem aktiven oder, wenn dort kein Platz ist, darunter (`sideFor`). Eine
   * behaltene Anordnung kommt dabei zurück.
   */
  function open(content: Content): void {
    unpark()
    dispatch({ type: 'open', content, edge: side() })
  }

  /**
   * Ein neues Feld an der Seite `edge` des Feldes `pane` oder, mit `'root'`, am
   * äußeren Rand, mit `content` oder leer (terminal/50). Es wird aktiv. Gibt
   * seine ID, oder `undefined`, wenn keins entstand (kein solches Feld, keine
   * offene Anordnung, oder `content` stand schon in einem Feld).
   */
  function splitAt(target: DropTarget, content?: Content): PaneId | undefined {
    const before = new Set(panes.value.map(({ id }) => id))
    dispatch(
      target.pane === 'root'
        ? { type: 'splitRoot', edge: target.edge, content }
        : { type: 'split', pane: target.pane, edge: target.edge, content }
    )
    const pane = activePane.value
    return pane !== undefined && !before.has(pane) ? pane : undefined
  }

  /** Die Seite, an der ein neues Feld neben dem aktiven entsteht; ohne Anordnung rechts. */
  function side(): Edge {
    return layout.value ? sideFor(layout.value, viewport.value) : 'right'
  }

  /** Etwas schwebt über einer Randzone, oder mit `undefined` nicht mehr. */
  function hover(target: DropTarget | undefined): void {
    hovering.value = target
  }

  return {
    view,
    set,
    restorations,
    dispatch,
    layout,
    parked,
    arrangement,
    arrangementPanes,
    sessionsInArrangement,
    park,
    unpark,
    refreshParked,
    offerRemembered,
    panes,
    activePane,
    active,
    isSplit,
    activeTerminal,
    activeReading,
    activeFile,
    terminalIds,
    newSessionShown,
    list,
    workflowView,
    epic,
    hovering,
    contentOf,
    paneOfSession,
    paneOfFile,
    sessionsInPanes,
    filesInPanes,
    paneOfTerminal,
    hasKeys,
    activate,
    activateNeighbour,
    open,
    splitAt,
    side,
    measured,
    maximized,
    toggleMaximized,
    restore,
    dividerMoving,
    moveDivider,
    takeShares,
    setDividerMoving,
    hover
  }
})
