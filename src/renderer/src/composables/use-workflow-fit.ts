import { watch } from 'vue'
import type { useCanvasSurface } from './use-canvas-surface'

/** Beim Verkleinern nur den automatisch gewählten Ausschnitt nachführen. */
export function useWorkflowFit(controller: ReturnType<typeof useCanvasSurface>, fit: () => Promise<void>) {
  let automatic = true
  function manual(event: WheelEvent | PointerEvent | MouseEvent) {
    if (event.type === 'pointermove' && !event.buttons) return
    automatic = false
  }
  function reset() {
    automatic = true
    void fit()
  }
  watch(
    () => controller.store.dimensions.width,
    (width, previous) => {
      if (automatic && width > 0 && width < previous && controller.nodes.value.length) void fit()
    },
    { flush: 'post' }
  )
  return { manual, reset }
}
