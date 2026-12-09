import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { paneIdOf, paneNumber, type PaneId } from '../../../shared/pane'
import { paneById, paneOfFile as findFilePane, paneOfSession as findSessionPane, panes as panesOf, setShare, setShares, type Content, type Edge, type Layout, type LayoutNode, type NodePath } from '../shell/layout'
import { activePaneOf, fileOf, keepShares, layoutOf, next, readingOf, terminalOf, viaOf, type ViewEvent } from '../shell/main-view'
import type { View } from '../shell/view-history'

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
  /** Wie viele Feld-IDs dieses Fensters schon vergeben hat: Keine kommt zweimal. */
  let paneCount = 0

  function apply(after: View): void {
    view.value = after
    // Nur das aktive Feld bleibt vergrößert; ist es weg oder wechselt die Tastatur, endet das Vergrößern.
    const layout = layoutOf(after)
    if (maximized.value !== undefined && (!layout || layout.active !== maximized.value)) maximized.value = undefined
  }

  /** Die Ansicht wechselt, etwa bei Zurück und Vor. Eine schon offene Teilung behält ihre Anteile. */
  function set(after: View): void {
    maximized.value = undefined
    // Kommt eine Anordnung von außen, vergibt das Fenster danach nur höhere IDs.
    const restored = layoutOf(after)
    if (restored) paneCount = Math.max(paneCount, ...panesOf(restored).map(({ id }) => paneNumber(id)))
    apply(keepShares(view.value, after))
  }

  function dispatch(event: ViewEvent): void {
    // Teilen, Schließen und jeder Wechsel der Ansicht stellen zuerst die Anordnung wieder her.
    if (event.type !== 'show' && event.type !== 'replace' && event.type !== 'follow' && event.type !== 'activate') maximized.value = undefined
    const after = next(view.value, event, paneIdOf(paneCount + 1))
    if (after === view.value) return
    paneCount += 1
    apply(after)
  }

  /** Die Anordnung der offenen Ansicht. */
  const layout = computed(() => layoutOf(view.value))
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
  const list = computed(() => (view.value.kind === 'archive' || view.value.kind === 'ended' ? view.value.kind : undefined))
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
  const sessionsInPanes = computed(() => new Set(panes.value.flatMap(({ content }) => (content?.kind === 'session' ? content.id : []))))
  /** Die Dateien, die in einem Feld stehen. */
  const filesInPanes = computed(() => new Set(panes.value.flatMap(({ content }) => (content?.kind === 'file' ? content.path : []))))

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

  /** Etwas schwebt über einer Randzone, oder mit `undefined` nicht mehr. */
  function hover(target: DropTarget | undefined): void {
    hovering.value = target
  }

  return {
    view,
    set,
    dispatch,
    layout,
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
