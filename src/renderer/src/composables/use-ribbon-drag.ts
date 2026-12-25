import type { RibbonArea } from '../../../shared/ribbon-areas'
import { slotAt } from '../frame/ribbon-order'
import type { RibbonLayout } from './use-ribbon-layout'
import { useSlotDrag } from './use-slot-drag'

/**
 * Ziehen im Ribbon (app-rahmen/77): Ein Bereich lässt sich zwischen zwei andere setzen. Der
 * eigene Typ hält Felder und Terminal heraus. `areaButtons`: die Knöpfe der Bereiche in
 * ihrer Reihenfolge.
 */
export function useRibbonDrag(layout: RibbonLayout, areaButtons: () => HTMLElement[]) {
  return useSlotDrag<RibbonArea>({
    type: 'application/x-minimap-ribbon-area',
    indexOf: (area) => layout.visible.value.indexOf(area),
    slotAt: (event) =>
      slotAt(
        event.clientY,
        areaButtons().map((button) => button.getBoundingClientRect())
      ),
    place: (area, slot) => layout.place(area, slot)
  })
}
