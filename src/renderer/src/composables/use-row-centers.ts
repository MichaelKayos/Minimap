/**
 * Die Mitten der Zeilen einer Liste, gemessen (git/06): Der Graph im Verlauf
 * der Git-Leiste zeichnet seine Linien danach, denn Details unter einer Zeile
 * schieben die folgenden nach unten. Neu gemessen wird nach jedem Zeichnen und
 * wenn sich die Größe der Liste ändert.
 */
import { onBeforeUnmount, onMounted, onUpdated, shallowRef, type Ref } from 'vue'

export interface RowCenters {
  /** Je Zeile (nach `data-row`) die Mitte in Pixeln ab dem oberen Rand der Liste. */
  ys: number[]
  /** Das untere Ende der Liste. */
  bottom: number
}

/** `selector` findet in der Liste die Elemente, deren Mitte zählt; jedes trägt `data-row`. */
export function useRowCenters(list: Ref<HTMLElement | null | undefined>, selector: string): Ref<RowCenters> {
  const centers = shallowRef<RowCenters>({ ys: [], bottom: 0 })
  let observer: ResizeObserver | undefined

  function measure(): void {
    const root = list.value
    if (!root) return
    const top = root.getBoundingClientRect().top
    const ys: number[] = []
    for (const element of root.querySelectorAll<HTMLElement>(selector)) {
      const row = Number(element.dataset['row'])
      const box = element.getBoundingClientRect()
      ys[row] = box.top - top + box.height / 2
    }
    const bottom = root.getBoundingClientRect().height
    const before = centers.value
    if (before.bottom !== bottom || before.ys.length !== ys.length || before.ys.some((y, at) => y !== ys[at]))
      centers.value = { ys, bottom }
  }

  onMounted(() => {
    measure()
    if (typeof ResizeObserver === 'undefined' || !list.value) return
    observer = new ResizeObserver(measure)
    observer.observe(list.value)
  })
  onUpdated(measure)
  onBeforeUnmount(() => observer?.disconnect())
  return centers
}
