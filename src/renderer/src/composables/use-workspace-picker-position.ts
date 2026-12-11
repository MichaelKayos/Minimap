import { watch, type Ref } from 'vue'
import { pickerPosition } from '../frame/workspace-switcher'
import { useWorkspaceSwitcherStore } from '../stores/workspace-switcher'
import { useDomEvent } from './use-dom-event'

/** Bei einer Größenänderung oder neuen Trefferliste bleibt die Auswahl am Auslöser. */
export function useWorkspacePickerPosition(panel: Ref<HTMLElement | null>): void {
  const ui = useWorkspaceSwitcherStore()

  function position(): void {
    if (!panel.value) return
    const anchor = ui.anchor?.element
    const rect = anchor?.getClientRects().length ? anchor.getBoundingClientRect() : undefined
    const align = rect ? (ui.anchor?.align ?? 'start') : 'end'
    const viewport = { width: window.innerWidth, height: window.innerHeight }
    const { left, top } = pickerPosition(rect, align, panel.value.getBoundingClientRect(), viewport)
    panel.value.style.left = `${left}px`
    panel.value.style.top = `${top}px`
  }

  useDomEvent('window', 'resize', position)
  watch(() => ui.anchor, position, { flush: 'post' })
  watch(
    panel,
    (element, _previous, cleanup) => {
      if (!element) return
      position()
      if (typeof ResizeObserver === 'undefined') return
      const observer = new ResizeObserver(position)
      observer.observe(element)
      cleanup(() => observer.disconnect())
    },
    { flush: 'post' }
  )
}
