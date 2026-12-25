import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { wheelShift } from '../frame/tab-order'

interface TabRow {
  /** Die Reihe der Tabs (`.tab-row`). */
  row: () => HTMLElement | null
  /** Der vordere Tab. */
  front: () => number | undefined
  /** Die Tabs in der Folge der Leiste. */
  ids: () => readonly number[]
}

/**
 * Die rollende Reihe der Tabs (app-rahmen/99, Plan Entscheidung 11): Werden die Tabs nicht schmaler als 120 px, rollt
 * sie waagerecht, auch mit dem senkrechten Mausrad; waagerechtes Wischen auf dem Touchpad rollt der Browser selbst.
 * Der vordere Tab steht nach jedem Wechsel, jedem Umordnen und wenn die Reihe schmaler wird ganz im Bild, ohne weiches Rollen (also auch bei
 * „Bewegung reduzieren“). Hatte ein Tab beim Umordnen den Fokus, behält er ihn.
 */
export function useTabRow({ row, front, ids }: TabRow) {
  const tabElement = (id: number | undefined): HTMLElement | null | undefined =>
    id === undefined ? undefined : row()?.querySelector<HTMLElement>(`[data-tab="${id}"]`)

  /** Rollt den Tab ganz ins Bild, sofort. */
  function reveal(id: number | undefined): void {
    tabElement(id)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }

  function onWheel(event: WheelEvent): void {
    const shift = wheelShift(event)
    const element = row()
    if (!shift || !element) return
    event.preventDefault()
    element.scrollLeft += shift
  }

  watch(front, (id) => void nextTick(() => reveal(id)), { immediate: true })

  // Wird das Fenster oder die Seitenleiste breiter oder schmaler, rollte der vordere Tab sonst aus dem Bild.
  let resize: ResizeObserver | undefined
  onMounted(() => {
    const element = row()
    if (!element || typeof ResizeObserver === 'undefined') return
    resize = new ResizeObserver(() => reveal(front()))
    resize.observe(element)
  })
  onBeforeUnmount(() => resize?.disconnect())

  /** Der Tab mit dem Fokus, bevor die Reihe sich neu ordnet. */
  let focused: number | undefined
  watch(
    () => ids().join(),
    () => {
      const active = document.activeElement
      focused = active instanceof HTMLElement && row()?.contains(active) ? Number(active.dataset['tab']) : undefined
    },
    { flush: 'pre' }
  )
  watch(
    () => ids().join(),
    () => {
      if (focused !== undefined && !Number.isNaN(focused)) tabElement(focused)?.focus()
      focused = undefined
      reveal(front())
    },
    { flush: 'post' }
  )

  return { reveal, onWheel }
}
