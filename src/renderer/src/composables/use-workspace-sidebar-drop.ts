import { ref, watch } from 'vue'
import { droppedTarget } from '../explorer/file-drag'
import { useDragStore } from '../stores/drag'

/** In der Mitte greift das normale Öffnen, an den Randzonen deren genaue Platzierung. */
export function useWorkspaceSidebarDrop() {
  const drag = useDragStore()
  const hovered = ref(false)
  watch(
    () => drag.fromSidebar,
    (active) => {
      if (!active) hovered.value = false
    }
  )

  function over(event: DragEvent): void {
    if (!drag.fromSidebar || !event.dataTransfer) return
    hovered.value = !event.defaultPrevented
    if (!hovered.value) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    drag.hoverEdge(undefined)
  }

  function leave(event: DragEvent): void {
    const target = event.relatedTarget
    if (!(target instanceof Node && event.currentTarget instanceof Node && event.currentTarget.contains(target))) {
      hovered.value = false
    }
  }

  function drop(event: DragEvent): void {
    if (!drag.fromSidebar || event.defaultPrevented) return
    event.preventDefault()
    drag.dropFromSidebar(droppedTarget(event.dataTransfer))
  }

  return { hovered, over, leave, drop }
}
