import { computed, ref } from 'vue'
import type { RibbonArea } from '../../../shared/ribbon-areas'
import { slotAt } from '../frame/ribbon-order'
import type { RibbonLayout } from './use-ribbon-layout'

const DRAG_TYPE = 'application/x-minimap-ribbon-area'

/**
 * Ziehen im Ribbon (app-rahmen/77): Ein Bereich lässt sich zwischen zwei andere setzen. Der
 * eigene Typ hält Felder und Terminal heraus. `areaButtons`: die Knöpfe der Bereiche in
 * ihrer Reihenfolge.
 */
export function useRibbonDrag(layout: RibbonLayout, areaButtons: () => HTMLElement[]) {
  const dragged = ref<RibbonArea>()
  const slot = ref<number>()

  /** Die Lücke für den Strich; keine, wo das Loslassen nichts änderte. */
  const dropSlot = computed(() => {
    if (!dragged.value || slot.value === undefined) return undefined
    const from = layout.visible.value.indexOf(dragged.value)
    return slot.value === from || slot.value === from + 1 ? undefined : slot.value
  })

  function start(area: RibbonArea, event: DragEvent): void {
    if (!event.dataTransfer) return
    dragged.value = area
    event.dataTransfer.setData(DRAG_TYPE, area)
    event.dataTransfer.effectAllowed = 'move'
  }

  function end(): void {
    dragged.value = undefined
    slot.value = undefined
  }

  function over(event: DragEvent): void {
    if (!dragged.value || !event.dataTransfer?.types.includes(DRAG_TYPE)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    slot.value = slotAt(
      event.clientY,
      areaButtons().map((button) => button.getBoundingClientRect())
    )
  }

  /** Nur das Verlassen des ganzen Ribbons zählt, nicht der Wechsel zwischen seinen Knöpfen. */
  function leave(event: DragEvent): void {
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) slot.value = undefined
  }

  function drop(event: DragEvent): void {
    const area = dragged.value
    const target = dropSlot.value
    end()
    if (!area || !event.dataTransfer?.types.includes(DRAG_TYPE)) return
    event.preventDefault()
    if (target !== undefined) layout.place(area, target)
  }

  return { dragged, dropSlot, start, end, over, leave, drop }
}
