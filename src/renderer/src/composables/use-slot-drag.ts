import { computed, ref } from 'vue'

interface SlotDrag<Item> {
  /** Der eigene Typ des Zugs; er hält Felder, Terminal und Explorer heraus, und Fremdes nimmt die Reihe nicht an. */
  type: string
  /** Die Stelle des Gezogenen in der Reihe. */
  indexOf: (item: Item) => number
  /** Die Lücke unter dem Zeiger. */
  slotAt: (event: DragEvent) => number
  /** Setzt das Gezogene in die Lücke `slot`. */
  place: (item: Item, slot: number) => void
}

/**
 * Ziehen in einer Reihe mit einem Strich an der Lücke (Ribbon app-rahmen/77, Tabs app-rahmen/99): `dropSlot` ist die
 * Lücke unter dem Zeiger, keine, wo das Loslassen nichts änderte (direkt vor und hinter dem Gezogenen).
 */
export function useSlotDrag<Item>({ type, indexOf, slotAt, place }: SlotDrag<Item>) {
  const dragged = ref<Item>()
  const slot = ref<number>()

  const dropSlot = computed(() => {
    if (dragged.value === undefined || slot.value === undefined) return undefined
    const from = indexOf(dragged.value as Item)
    return slot.value === from || slot.value === from + 1 ? undefined : slot.value
  })

  function start(item: Item, event: DragEvent): void {
    if (!event.dataTransfer) return
    dragged.value = item
    event.dataTransfer.setData(type, String(item))
    event.dataTransfer.effectAllowed = 'move'
  }

  function end(): void {
    dragged.value = undefined
    slot.value = undefined
  }

  const ours = (event: DragEvent): boolean => dragged.value !== undefined && !!event.dataTransfer?.types.includes(type)

  function over(event: DragEvent): void {
    if (!ours(event)) return
    event.preventDefault()
    event.dataTransfer!.dropEffect = 'move'
    slot.value = slotAt(event)
  }

  /** Nur das Verlassen der ganzen Reihe zählt, nicht der Wechsel zwischen ihren Einträgen. */
  function leave(event: DragEvent): void {
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) slot.value = undefined
  }

  function drop(event: DragEvent): void {
    const item = dragged.value as Item | undefined
    const target = dropSlot.value
    const taken = ours(event)
    end()
    if (!taken || item === undefined) return
    event.preventDefault()
    if (target !== undefined) place(item, target)
  }

  return { dragged, dropSlot, start, end, over, leave, drop }
}
