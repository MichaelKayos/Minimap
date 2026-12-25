import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type { PaneId } from '../../../shared/pane'
import { createDragMarks, type Dropped, type NewKind, type SidebarDragItem } from '../frame/drag-data'
import { moveToEdge } from '../frame/edge-drop'
import type { Content, Edge } from '../frame/layout'
import { useDialogsStore } from './dialogs'
import { useEnvironmentStore } from './environment'
import { useNewSessionStore } from './new-session'
import { useRightSidebarStore } from './right-sidebar'
import { useShellsStore } from './shells'
import { useSessionPanesStore } from './session-panes'
import { useViewStore } from './view'
import type { DropTarget } from './view-panes'
import { useViewTabsStore } from './view-tabs'
import { useViewPanesStore } from './view-panes'
import { useViewOpenStore } from './view-open'
import type { SessionId } from '../../../shared/brands'

/**
 * Wofür das Popup mit dem Raster offen ist: neben einem Feld (`beside`, die
 * Session kommt in ein neues Feld daneben) oder für ein leeres Feld (`into`).
 */
interface PickerFor {
  pane: PaneId
  mode: 'beside' | 'into'
  owner: number
}

/**
 * Ziehen an die Randzonen der Felder und den äußeren Rand des Hauptbereichs,
 * und das Popup mit dem Raster, aus dem man Sessions zieht oder wählt. Aus dem
 * Terminals-Store gezogen (user-interface/02).
 */
export const useDragStore = defineStore('drag', () => {
  const view = useViewStore()
  const viewPanes = useViewPanesStore()
  const viewTabs = useViewTabsStore()
  const viewOpen = useViewOpenStore()
  const dialogs = useDialogsStore()
  const sessionPanes = useSessionPanesStore()
  const newSessions = useNewSessionStore()
  const shells = useShellsStore()
  /** Die Marken der neuesten Züge: was beim Loslassen als eigener Zug dieses Fensters gilt. */
  const marks = createDragMarks()
  // Ein Pfad gilt nur in seiner Umgebung, Sessions, Shells und Felder ebenso: Mit ihr verfallen die Marken.
  // `fileDragEnded` lässt sie dagegen stehen, denn das Ende eines Zugs kommt nicht immer an.
  const environment = useEnvironmentStore()
  watch(
    () => environment.environment?.path,
    () => marks.forget(),
    { flush: 'sync' }
  )
  /** Was gerade gezogen wird: eine Datei aus dem Baum, eine Session oder ein Feld an seiner Kopfzeile. */
  const dragging = ref<'file' | 'session' | 'pane' | 'sidebar' | 'from-sidebar'>()
  const draggedItem = ref<SidebarDragItem>()
  /** Das Feld, das gerade an seiner Kopfzeile gezogen wird (app-rahmen/40): Es zeigt selbst keine Randzonen. */
  const draggedPane = ref<PaneId>()
  // Die Daten des Browsers werden erst beim Loslassen lesbar. Für die Vorschau kennen wir die eigene Quelle.
  const source = shallowRef<Dropped>()
  let restoreZoom: (() => void) | undefined
  /** Das Popup mit dem Raster. Beim Ziehen bleibt es unsichtbar im Dokument, bis das Ziehen endet. */
  const picker = ref<'closed' | 'open' | 'dragging'>('closed')
  /** Für welches Feld das Popup offen ist. */
  const pickerFor = ref<PickerFor>()
  const pickerOpen = computed(() => picker.value !== 'closed')
  /** Die Auswahl einer Session ist offen (nicht beim Ziehen): Alles dahinter ruht. */
  const pickerBlocks = computed(() => picker.value === 'open')
  const fromSidebar = computed(() => dragging.value === 'from-sidebar')
  const movesResource = computed(() => fromSidebar.value || dragging.value === 'session')
  let dragTimer: ReturnType<typeof setTimeout> | undefined
  /** Randzonen gibt es an jedem Feld, sobald eine Anordnung offen ist, auch wenn schon geteilt ist. */
  const workspaceDrag = computed(() => !!dragging.value && dragging.value !== 'sidebar' && !!view.layout)
  const zonesShown = workspaceDrag
  const centerShown = computed(() => workspaceDrag.value && dragging.value !== 'pane')

  /** Eine Datei aus dem Baum wird gezogen. Die Randzonen zeigen sich erst danach. */
  function fileDragStarted(path?: string): void {
    source.value = path === undefined ? undefined : { path }
    // Im selben Zug Zonen einzublenden, bricht das Ziehen im Browser ab.
    dragTimer = setTimeout(() => (dragging.value = 'file'), 0)
  }

  /**
   * Eine Session aus dem Popup wird gezogen. Das Popup verschwindet erst danach
   * und bleibt im Dokument: Verschwände die Quelle, käme ihr Ende nicht an.
   */
  function sessionDragStarted(resource?: Dropped): void {
    source.value = resource
    const item = resource && ('sessionId' in resource || 'shellId' in resource) ? resource : undefined
    dragTimer = setTimeout(() => {
      dragging.value = 'session'
      draggedItem.value = item
      picker.value = 'dragging'
    }, 0)
  }

  /** Eine Session oder Shell wird ohne das Raster-Popup gezogen. */
  function contentDragStarted(item?: SidebarDragItem, sidebarOnly = false): void {
    source.value = item
    dragTimer = setTimeout(() => {
      draggedItem.value = item
      dragging.value = sidebarOnly ? 'sidebar' : 'session'
    }, 0)
  }

  /** Die Kopfzeile der rechten Seitenleiste zieht ihren Inhalt in den Workspace zurück. */
  function sidebarReturnStarted(): void {
    const { sessionId, shellId } = useRightSidebarStore()
    source.value = sessionId ? { sessionId } : shellId ? { shellId } : undefined
    dragTimer = setTimeout(() => (dragging.value = 'from-sidebar'), 0)
  }

  /**
   * Ein Feld wird an seiner Kopfzeile gezogen (app-rahmen/40). War eins vergrößert,
   * ist zuerst die Anordnung wieder da; danach zeigen die anderen Felder ihre Randzonen.
   */
  function paneDragStarted(pane: PaneId): void {
    source.value = { pane }
    dragTimer = setTimeout(() => {
      const shown = view.layout
      const zoomed = viewPanes.maximized
      if (zoomed)
        restoreZoom = () => {
          if (view.layout === shown && view.activePane === zoomed && !viewPanes.maximized)
            viewPanes.toggleMaximized(zoomed)
        }
      viewPanes.restore()
      draggedPane.value = pane
      dragging.value = 'pane'
    }, 0)
  }

  function fileDragEnded(): void {
    clearTimeout(dragTimer)
    dragging.value = undefined
    draggedPane.value = undefined
    source.value = undefined
    draggedItem.value = undefined
    if (picker.value === 'dragging') picker.value = 'closed'
    viewPanes.hover(undefined)
    restoreZoom?.()
    restoreZoom = undefined
  }

  /**
   * Das Popup mit dem Raster öffnet sich für das Feld `pane` (ohne: das aktive):
   * neben ihm, oder für ein leeres Feld mit `into`. Es gibt immer Platz zum
   * Teilen, darum geht es immer, solange eine Anordnung offen ist.
   */
  function openPicker(pane?: PaneId, mode: PickerFor['mode'] = 'beside'): void {
    const target = pane ?? view.activePane
    if (target === undefined || dialogs.open) return
    pickerFor.value = { pane: target, mode, owner: view.restorations }
    picker.value = 'open'
  }

  function closePicker(): void {
    if (picker.value === 'open') picker.value = 'closed'
  }

  function pickerTarget(mode: PickerFor['mode']): PickerFor | undefined {
    const chosen = pickerFor.value
    if (picker.value !== 'open' || chosen?.mode !== mode || chosen.owner !== view.restorations) return undefined
    if (!view.panes.some(({ id }) => id === chosen.pane)) return undefined
    return chosen
  }

  /** Etwas schwebt über einer Randzone, oder `undefined`: über keiner mehr. */
  function hoverEdge(target: DropTarget | undefined): void {
    if (zonesShown.value || !target) viewPanes.hover(target)
  }

  /** Der Zug eines schon gezeigten Inhalts verschiebt sein Feld; nur im vorderen Tab (`homeElsewhere`). */
  function movingPane(dropped: Dropped | undefined): PaneId | undefined {
    if (!dropped) return undefined
    if ('pane' in dropped) return dropped.pane
    const content = previewContent(dropped)
    const home = content && content.kind !== 'shell' ? viewTabs.homeOf(content) : undefined
    return home !== undefined && viewTabs.inFront(home) ? home : undefined
  }

  /**
   * Ein Inhalt mit Zuhause in einem anderen Tab bleibt dort (app-rahmen/94): Ziehen in eine Randzone ist für ihn aus,
   * wie für eine Shell, die schon in einem Feld steht.
   */
  function homeElsewhere(dropped: Dropped | undefined): boolean {
    const content = previewContent(dropped)
    const home = content && viewTabs.homeOf(content)
    return home !== undefined && !viewTabs.inFront(home)
  }

  function previewContent(dropped: Dropped | undefined): Content | undefined {
    if (!dropped) return undefined
    if ('path' in dropped) return { kind: 'file', path: dropped.path }
    if ('sessionId' in dropped) return { kind: 'session', id: dropped.sessionId, reading: true }
    if ('shellId' in dropped) return { kind: 'shell', shell: dropped.shellId }
    return undefined
  }

  /** Ein Ausblick ohne Änderungen am Workspace oder Starten eines Prozesses. */
  function edgePreview(target: DropTarget) {
    const dropped = source.value
    if (dropped && 'shellId' in dropped && !shellAvailable(dropped.shellId)) return undefined
    if (homeElsewhere(dropped)) return undefined
    return viewPanes.previewEdge(target, movingPane(dropped), previewContent(dropped))
  }

  /**
   * Loslassen in einer Randzone: Ein Feld verschiebt sich dorthin; eine Datei
   * oder Session öffnet sich im neuen Feld, oder, steht sie schon in einem Feld,
   * verschiebt sich dieses (kein zweites Feld, app-rahmen/39 und 40).
   */
  function dropAtEdge(target: DropTarget, dropped: Dropped): void {
    if (fromSidebar.value) return dropFromSidebar(dropped, target)
    if (zonesShown.value) {
      if ('fresh' in dropped) openNewAt(target, dropped.fresh)
      else placeAt(target, dropped)
    }
    fileDragEnded()
  }

  function dropInto(pane: PaneId, dropped: Dropped): void {
    const target = view.panes.find(({ id }) => id === pane)
    if (!centerShown.value || !target || target.content || target.locked) return fileDragEnded()
    if (fromSidebar.value) return dropFromSidebar(dropped, { slot: pane })
    if ('path' in dropped) void viewPanes.fillPane(pane, { kind: 'file', path: dropped.path })
    if ('sessionId' in dropped) sessionPanes.openSessionInto(pane, dropped.sessionId)
    if ('shellId' in dropped && shells.byId(dropped.shellId))
      void viewPanes.fillPane(pane, { kind: 'shell', shell: dropped.shellId })
    if ('fresh' in dropped) {
      if (dropped.fresh === 'shell') shells.openInto(pane)
      else void newSessions.startInPane(pane)
    }
    fileDragEnded()
  }

  function dropFromSidebar(dropped: Dropped | undefined, target?: DropTarget | { slot: PaneId }): void {
    if (fromSidebar.value && dropped && ('sessionId' in dropped || 'shellId' in dropped)) {
      useRightSidebarStore().returnDragged(dropped, target)
    }
    fileDragEnded()
  }

  /** Eine Datei, Session oder ein Feld an der Randzone. */
  function placeAt(target: DropTarget, dropped: Exclude<Dropped, { fresh: NewKind }>): void {
    if ('shellId' in dropped) return placeShellAt(target, dropped.shellId)
    if (homeElsewhere(dropped)) return
    const existing = movingPane(dropped)
    if (existing !== undefined) void view.navigate(moveToEdge(target, existing))
    else if ('path' in dropped) viewOpen.showFileAt(target, dropped.path)
    else if ('sessionId' in dropped) sessionPanes.openSessionAt(target, dropped.sessionId)
  }

  /** „Neue Session“ oder „Neues Terminal“ im neuen Feld an der Randzone (terminal/56). */
  function openNewAt(target: DropTarget, what: NewKind): void {
    if (what === 'shell') shells.openAt(target)
    else void newSessions.startAt(target)
  }

  /** Dieselbe Teilung wie beim Ziehen, für eine gewählte Seite im Popup. */
  function chooseSessionAtEdge(edge: Edge, sessionId: SessionId): void {
    const chosen = pickerTarget('beside')
    if (!chosen) return
    closePicker()
    sessionPanes.openSessionAt({ pane: chosen.pane, edge }, sessionId)
  }

  /** „Neue Session“ oder „Neues Terminal“ an einer gewählten Seite des Feldes, aus dem das Popup kam (terminal/56). */
  function chooseNewAtEdge(edge: Edge, what: NewKind): void {
    const chosen = pickerTarget('beside')
    if (!chosen) return
    closePicker()
    openNewAt({ pane: chosen.pane, edge }, what)
  }

  /** Die Session für das leere Feld, aus dem das Popup kam. */
  function chooseSessionInto(sessionId: SessionId): void {
    const chosen = pickerTarget('into')
    if (!chosen) return
    closePicker()
    sessionPanes.openSessionInto(chosen.pane, sessionId)
  }

  /** Eine Shell bleibt einmalig, auch wenn ihr Tab hinter dem vorderen wartet, montiert oder nicht. */
  function shellAvailable(shellId: string): boolean {
    return !!shells.byId(shellId) && viewTabs.homeOf({ kind: 'shell', shell: shellId }) === undefined
  }

  function placeShellAt(target: DropTarget, shellId: string): void {
    if (!view.layout || !shells.byId(shellId)) return
    if (target.pane !== 'root' && !view.panes.some(({ id }) => id === target.pane)) return
    if (!shellAvailable(shellId)) return
    viewPanes.splitAt(target, { kind: 'shell', shell: shellId })
  }

  function chooseShellAtEdge(edge: Edge, shellId: string): void {
    const chosen = pickerTarget('beside')
    if (!chosen) return
    closePicker()
    placeShellAt({ pane: chosen.pane, edge }, shellId)
  }

  function chooseShellInto(shellId: string): void {
    const chosen = pickerTarget('into')
    if (!chosen || !shells.byId(shellId)) return
    closePicker()
    void viewPanes.fillPane(chosen.pane, { kind: 'shell', shell: shellId })
  }

  return {
    marks,
    dragging,
    draggedPane,
    draggedItem,
    fromSidebar,
    movesResource,
    picker,
    pickerFor,
    pickerOpen,
    pickerBlocks,
    zonesShown,
    centerShown,
    fileDragStarted,
    contentDragStarted,
    sidebarReturnStarted,
    sessionDragStarted,
    paneDragStarted,
    fileDragEnded,
    openPicker,
    closePicker,
    hoverEdge,
    edgePreview,
    dropAtEdge,
    dropInto,
    dropFromSidebar,
    chooseSessionAtEdge,
    chooseNewAtEdge,
    chooseSessionInto,
    shellAvailable,
    chooseShellAtEdge,
    chooseShellInto
  }
})
