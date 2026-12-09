import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { primaryOf } from '../shell/main-view'
import type { Side } from '../sessions/split-view'
import { useDialogsStore } from './dialogs'
import { useTerminalsStore } from './terminals'
import { useViewStore } from './view'

/**
 * Ziehen an den Rand und das Popup mit dem Raster, aus dem man Sessions zieht
 * oder neben das Vollbild wählt. Aus dem Terminals-Store gezogen (technik/136).
 */
export const useDragStore = defineStore('drag', () => {
  const view = useViewStore()
  const dialogs = useDialogsStore()
  const terminals = useTerminalsStore()
  /** Was gerade zum Rand gezogen wird: eine Datei aus dem Baum oder eine Session aus dem Popup. */
  const dragging = ref<'file' | 'session'>()
  /** Das Popup mit dem Raster. Beim Ziehen bleibt es unsichtbar im Dokument, bis das Ziehen endet. */
  const picker = ref<'closed' | 'open' | 'dragging'>('closed')
  const pickerOpen = computed(() => picker.value !== 'closed')
  let dragTimer: ReturnType<typeof setTimeout> | undefined
  /** Randzonen gibt es nur, wenn genau eine Session oder Datei den Hauptbereich füllt. */
  const zonesShown = computed(() => !!dragging.value && !!primaryOf(view.view) && !view.splitView.second)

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

  function fileDragEnded(): void {
    clearTimeout(dragTimer)
    dragging.value = undefined
    if (picker.value === 'dragging') picker.value = 'closed'
    view.hover(undefined)
  }

  /** Das Popup mit dem Raster öffnet sich, solange nichts geteilt ist. */
  function openPicker(): void {
    if (view.splitView.second || dialogs.busy() || dialogs.searchOpen) return
    if (primaryOf(view.view)) picker.value = 'open'
  }

  function closePicker(): void {
    if (picker.value === 'open') picker.value = 'closed'
  }

  /** Etwas schwebt über einer Randzone, oder `undefined`: über keiner mehr. */
  function hoverEdge(side: Side | undefined): void {
    if (zonesShown.value) view.hover(side)
  }

  /** Loslassen in einer Randzone: Datei oder Session öffnet sich in der freien Hälfte. */
  function dropAtEdge(side: Side, dropped: { path: string } | { sessionId: string }): void {
    if (zonesShown.value) {
      if ('path' in dropped) view.dispatch({ type: 'split', side, content: { kind: 'file', path: dropped.path } })
      else terminals.openSessionAtEdge(side, dropped.sessionId)
    }
    fileDragEnded()
  }

  /** Dieselbe Teilung wie beim Ziehen, für eine gewählte Seite im Popup. */
  function chooseSessionAtEdge(side: Side, sessionId: string): void {
    if (picker.value !== 'open' || view.splitView.second) return
    closePicker()
    terminals.openSessionAtEdge(side, sessionId)
  }

  return {
    dragging,
    picker,
    pickerOpen,
    zonesShown,
    fileDragStarted,
    sessionDragStarted,
    fileDragEnded,
    openPicker,
    closePicker,
    hoverEdge,
    dropAtEdge,
    chooseSessionAtEdge
  }
})
