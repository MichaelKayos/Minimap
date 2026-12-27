import { onBeforeUnmount, ref, watch } from 'vue'
import { useDragStore } from '../stores/drag'
import { useViewTabsStore } from '../stores/view-tabs'

/** So lange schwebt ein gezogenes Feld über einem Tab, bis dieser nach vorn kommt (app-rahmen/100). */
export const PANE_TAB_DWELL_MS = 600

/**
 * Ein Feld, an seiner Kopfzeile gezogen (`stores/drag.ts`, app-rahmen/40), fällt auf einen Tab der Leiste
 * (app-rahmen/100): Ziel ist ein anderer Workspace-Tab als der eigene (`moveTargets`); über ihm zeigt der Tab, dass
 * er es nimmt (`over`), nach `PANE_TAB_DWELL_MS` kommt er nach vorn, und Loslassen legt das Feld dort rechts neben
 * das aktive. Der eigene Tab, lose und feste nehmen nichts an. Das Umordnen der Tabs (`use-tab-drag.ts`) bringt
 * seinen eigenen Typ mit und kommt hier nicht an: Hier zählt nur ein Feld im Zug.
 */
export function usePaneTabDrop() {
  const viewTabs = useViewTabsStore()
  const drag = useDragStore()
  /** Der Tab, über dem gerade ein Feld schwebt, das er nimmt. */
  const over = ref<number>()
  let timer: ReturnType<typeof setTimeout> | undefined

  const draggedPane = () => (drag.dragging === 'pane' ? drag.draggedPane : undefined)
  const takes = (tab: number): boolean => {
    const pane = draggedPane()
    return pane !== undefined && viewTabs.moveTargets(pane).includes(tab)
  }

  function clear(): void {
    clearTimeout(timer)
    timer = undefined
    over.value = undefined
  }

  /** Über dem Tab: Er nimmt das Feld an; schwebt es lange genug, kommt er nach vorn. */
  function hover(tab: number, event: DragEvent): void {
    if (!takes(tab)) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    if (over.value === tab) return
    clear()
    over.value = tab
    timer = setTimeout(() => {
      timer = undefined
      if (over.value === tab && takes(tab)) void viewTabs.showTab(tab)
    }, PANE_TAB_DWELL_MS)
  }

  /** Nur das Verlassen des ganzen Tabs zählt, nicht der Wechsel zwischen seinen Teilen. */
  function leave(tab: number, event: DragEvent): void {
    if ((event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) return
    if (over.value === tab) clear()
  }

  function drop(tab: number, event: DragEvent): void {
    const pane = draggedPane()
    const taken = takes(tab)
    clear()
    if (pane === undefined || !taken) return
    event.preventDefault()
    void viewTabs.moveToTab(pane, tab)
    // Der Tab des Felds kann beim Verweilen nach hinten gegangen sein: Sein Ende des Zugs kommt dann nicht sicher an.
    drag.fileDragEnded()
  }

  watch(
    () => drag.dragging,
    (dragging) => dragging !== 'pane' && clear()
  )
  onBeforeUnmount(clear)

  return {
    over,
    /** Die Hörer eines Tabs (`v-on`). */
    on: (tab: number) => ({
      dragenter: (event: DragEvent) => hover(tab, event),
      dragover: (event: DragEvent) => hover(tab, event),
      dragleave: (event: DragEvent) => leave(tab, event),
      drop: (event: DragEvent) => drop(tab, event)
    })
  }
}
