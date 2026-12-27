import { dropMove, tabSlotAt } from '../frame/tab-order'
import { useSlotDrag } from './use-slot-drag'

interface TabOrder {
  /** Die Tabs in der Folge der Leiste. */
  ids: () => readonly number[]
  /** Die Elemente der Tabs in derselben Folge. */
  elements: () => readonly HTMLElement[]
  move: (tab: number, to: number) => void
}

/**
 * Ziehen ordnet die Tabs um (app-rahmen/99, Plan Entscheidung 12, wie im Ribbon): Ein Strich zeigt die Lücke unter dem
 * Zeiger, das Loslassen setzt den Tab dorthin. Der eigene Typ hält Felder, Terminal und Explorer heraus; ein Feld, das
 * später auf einen Tab fällt (app-rahmen/100), bringt seinen eigenen mit. Verschieben ist kein Schritt im Verlauf und
 * wechselt keine Ansicht.
 */
export function useTabDrag({ ids, elements, move }: TabOrder) {
  const indexOf = (tab: number): number => ids().indexOf(tab)
  const drag = useSlotDrag<number>({
    type: 'application/x-minimap-tab',
    indexOf,
    slotAt: (event) =>
      tabSlotAt(
        event.clientX,
        elements().map((element) => element.getBoundingClientRect())
      ),
    place: (tab, slot) => {
      const to = dropMove(indexOf(tab), slot)
      if (to !== undefined) move(tab, to)
    }
  })

  /** Der Strich am Tab `index`: vor ihm, oder hinter dem letzten. */
  function lineAt(index: number): 'before' | 'after' | undefined {
    const slot = drag.dropSlot.value
    if (slot === index) return 'before'
    return slot === index + 1 && index === ids().length - 1 ? 'after' : undefined
  }

  return { lineAt, start: drag.start, end: drag.end, over: drag.over, leave: drag.leave, drop: drag.drop }
}
