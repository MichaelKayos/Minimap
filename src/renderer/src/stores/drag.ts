import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { PaneId } from '../../../shared/pane'
import type { Edge } from '../layout'
import { useDialogsStore } from './dialogs'
import { useTerminalsStore } from './terminals'
import { useViewStore, type DropTarget } from './view'

/**
 * Wofür das Popup mit dem Raster offen ist: neben einem Feld (`beside`, die
 * Session kommt in ein neues Feld daneben) oder für ein leeres Feld (`into`).
 */
interface PickerFor {
  pane: PaneId
  mode: 'beside' | 'into'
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
  /** Was gerade gezogen wird: eine Datei aus dem Baum oder eine Session aus dem Popup. */
  const dragging = ref<'file' | 'session'>()
  /** Das Popup mit dem Raster. Beim Ziehen bleibt es unsichtbar im Dokument, bis das Ziehen endet. */
  const picker = ref<'closed' | 'open' | 'dragging'>('closed')
  /** Für welches Feld das Popup offen ist. */
  const pickerFor = ref<PickerFor>()
  const pickerOpen = computed(() => picker.value !== 'closed')
  let dragTimer: ReturnType<typeof setTimeout> | undefined
  /** Randzonen gibt es an jedem Feld, sobald eine Anordnung offen ist, auch wenn schon geteilt ist. */
  const zonesShown = computed(() => !!dragging.value && !!view.layout)

  /** Eine Datei aus dem Baum wird gezogen. Die Randzonen zeigen sich erst danach. */
  function fileDragStarted(): void {
    // Im selben Zug Zonen einzublenden, bricht das Ziehen im Browser ab.
    dragTimer = setTimeout(() => (dragging.value = 'file'), 0)
  }

  /**
   * Eine Session aus dem Popup wird gezogen. Das Popup verschwindet erst danach
   * und bleibt im Dokument: Verschwände die Quelle, käme ihr Ende nicht an.
   */
  function sessionDragStarted(): void {
    dragTimer = setTimeout(() => {
      dragging.value = 'session'
      picker.value = 'dragging'
    }, 0)
  }

  /** Eine Session aus dem Session-Baum wird gezogen (app-rahmen/39): Die Randzonen zeigen sich wie bei einer Datei. */
  function treeSessionDragStarted(): void {
    dragTimer = setTimeout(() => (dragging.value = 'session'), 0)
  }

  function fileDragEnded(): void {
    clearTimeout(dragTimer)
    dragging.value = undefined
    if (picker.value === 'dragging') picker.value = 'closed'
    view.hover(undefined)
  }

  /**
   * Das Popup mit dem Raster öffnet sich für das Feld `pane` (ohne: das aktive):
   * neben ihm, oder für ein leeres Feld mit `into`. Es gibt immer Platz zum
   * Teilen, darum geht es immer, solange eine Anordnung offen ist.
   */
  function openPicker(pane?: PaneId, mode: PickerFor['mode'] = 'beside'): void {
    const target = pane ?? view.activePane
    if (target === undefined || dialogs.busy() || dialogs.searchOpen) return
    pickerFor.value = { pane: target, mode }
    picker.value = 'open'
  }

  function closePicker(): void {
    if (picker.value === 'open') picker.value = 'closed'
  }

  /** Etwas schwebt über einer Randzone, oder `undefined`: über keiner mehr. */
  function hoverEdge(target: DropTarget | undefined): void {
    if (zonesShown.value || !target) view.hover(target)
  }

  /** Loslassen in einer Randzone: Datei oder Session öffnet sich im neuen Feld. */
  function dropAtEdge(target: DropTarget, dropped: { path: string } | { sessionId: string }): void {
    if (zonesShown.value) {
      if ('path' in dropped) terminals.showFileAt(target, dropped.path)
      else terminals.openSessionAt(target, dropped.sessionId)
    }
    fileDragEnded()
  }

  /** Dieselbe Teilung wie beim Ziehen, für eine gewählte Seite im Popup. */
  function chooseSessionAtEdge(edge: Edge, sessionId: string): void {
    const chosen = pickerFor.value
    if (picker.value !== 'open' || !chosen) return
    closePicker()
    terminals.openSessionAt({ pane: chosen.pane, edge }, sessionId)
  }

  /** Die Session für das leere Feld, aus dem das Popup kam. */
  function chooseSessionInto(sessionId: string): void {
    const chosen = pickerFor.value
    if (picker.value !== 'open' || chosen?.mode !== 'into') return
    closePicker()
    terminals.openSessionInto(chosen.pane, sessionId)
  }

  return {
    dragging,
    picker,
    pickerFor,
    pickerOpen,
    zonesShown,
    fileDragStarted,
    treeSessionDragStarted,
    sessionDragStarted,
    fileDragEnded,
    openPicker,
    closePicker,
    hoverEdge,
    dropAtEdge,
    chooseSessionAtEdge,
    chooseSessionInto
  }
})
