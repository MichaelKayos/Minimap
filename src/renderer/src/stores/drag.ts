import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { PaneId } from '../../../shared/pane'
import type { Dropped, SidebarDragItem } from '../explorer/file-drag'
import type { NewKind } from '../sessions/session-picker'
import { moveToEdge } from '../frame/edge-drop'
import type { Content, Edge } from '../frame/layout'
import { useDialogsStore } from './dialogs'
import { useNewSessionStore } from './new-session'
import { useRightSidebarStore } from './right-sidebar'
import { useShellsStore } from './shells'
import { useTerminalsStore } from './terminals'
import { useViewStore, type DropTarget } from './view'
import type { SessionId } from '../../../shared/brands'

/**
 * Wofür das Popup mit dem Raster offen ist: neben einem Feld (`beside`, die
 * Session kommt in ein neues Feld daneben) oder für ein leeres Feld (`into`).
 */
interface PickerFor {
  pane: PaneId
  mode: 'beside' | 'into'
  owner: number
  kind?: 'session' | 'shell'
}

/**
 * Ziehen an die Randzonen der Felder und den äußeren Rand des Hauptbereichs,
 * und das Popup mit dem Raster, aus dem man Sessions zieht oder wählt. Aus dem
 * Terminals-Store gezogen (technik/136).
 */
export const useDragStore = defineStore('drag', () => {
  const view = useViewStore()
  const dialogs = useDialogsStore()
  const terminals = useTerminalsStore()
  const newSessions = useNewSessionStore()
  const shells = useShellsStore()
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
  const fromSidebar = computed(() => dragging.value === 'from-sidebar')
  const movesResource = computed(() => fromSidebar.value || dragging.value === 'session')
  let dragTimer: ReturnType<typeof setTimeout> | undefined
  /** Randzonen gibt es an jedem Feld, sobald eine Anordnung offen ist, auch wenn schon geteilt ist. */
  const workspaceDrag = computed(() => !!dragging.value && dragging.value !== 'sidebar' && !!view.layout)
  const zonesShown = computed(() => workspaceDrag.value && !view.arrangement?.fixed)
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
      const zoomed = view.maximized
      if (zoomed)
        restoreZoom = () => {
          if (view.layout === shown && view.activePane === zoomed && !view.maximized) view.toggleMaximized(zoomed)
        }
      view.restore()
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
    view.hover(undefined)
    restoreZoom?.()
    restoreZoom = undefined
  }

  /**
   * Das Popup mit dem Raster öffnet sich für das Feld `pane` (ohne: das aktive):
   * neben ihm, oder für ein leeres Feld mit `into`. Es gibt immer Platz zum
   * Teilen, darum geht es immer, solange eine Anordnung offen ist.
   */
  function openPicker(pane?: PaneId, mode: PickerFor['mode'] = 'beside', kind?: PickerFor['kind']): void {
    const target = pane ?? view.activePane
    if (target === undefined || dialogs.open) return
    pickerFor.value = { pane: target, mode, owner: view.restorations, ...(kind && { kind }) }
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
    if (zonesShown.value || !target) view.hover(target)
  }

  /** Der Zug eines schon gezeigten Inhalts verschiebt sein Feld. */
  function movingPane(dropped: Dropped | undefined): PaneId | undefined {
    if (!dropped) return undefined
    if ('pane' in dropped) return dropped.pane
    if ('path' in dropped) return view.paneOfFile(dropped.path)
    if ('sessionId' in dropped) return view.paneOfSession(dropped.sessionId)
    return undefined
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
    return view.previewEdge(target, movingPane(dropped), previewContent(dropped))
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
    if ('path' in dropped) void view.fillPane(pane, { kind: 'file', path: dropped.path })
    if ('sessionId' in dropped) terminals.openSessionInto(pane, dropped.sessionId)
    if ('shellId' in dropped && shells.byId(dropped.shellId))
      void view.fillPane(pane, { kind: 'shell', shell: dropped.shellId })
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
    const existing = movingPane(dropped)
    if (existing !== undefined) void view.navigate(moveToEdge(target, existing))
    else if ('path' in dropped) view.showFileAt(target, dropped.path)
    else if ('sessionId' in dropped) terminals.openSessionAt(target, dropped.sessionId)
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
    terminals.openSessionAt({ pane: chosen.pane, edge }, sessionId)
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
    terminals.openSessionInto(chosen.pane, sessionId)
  }

  /** Eine Shell bleibt einmalig, auch wenn ihre Anordnung hinter einer Detailansicht wartet. */
  function shellAvailable(shellId: string): boolean {
    return (
      !!shells.byId(shellId) &&
      !view.retainedPanes.some(({ content }) => content?.kind === 'shell' && content.shell === shellId)
    )
  }

  function placeShellAt(target: DropTarget, shellId: string): void {
    if (!view.layout || !shells.byId(shellId)) return
    if (target.pane !== 'root' && !view.panes.some(({ id }) => id === target.pane)) return
    if (view.arrangement?.fixed) {
      void view.placeFixed({ content: { kind: 'shell', shell: shellId }, label: shells.titleOf(shellId), target })
      return
    }
    if (!shellAvailable(shellId)) return
    view.splitAt(target, { kind: 'shell', shell: shellId })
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
    void view.fillPane(chosen.pane, { kind: 'shell', shell: shellId })
  }

  return {
    dragging,
    draggedPane,
    draggedItem,
    fromSidebar,
    movesResource,
    picker,
    pickerFor,
    pickerOpen,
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
