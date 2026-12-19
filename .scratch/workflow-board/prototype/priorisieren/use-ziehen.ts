/**
 * Ordnen per Ziehen (Q104, „Karten machen Platz“): Während des Ziehens ordnet sich die Liste live neu, die gezogene
 * Karte bleibt als Lücke an ihrer neuen Stelle. Erst das Ablegen schreibt; Esc oder Loslassen außerhalb nimmt zurück.
 * Die Grenze ist die Mitte der Karte darunter, so springt nichts hin und her.
 */
import { computed, ref } from 'vue'
import { moved } from './reihenfolge'

export function useReorder(options: {
  ids: () => readonly string[]
  commit: (next: string[], id: string) => void
  enabled: () => boolean
}) {
  const dragging = ref<string>()
  const preview = ref<string[]>()
  let dropped = false

  const order = computed(() => preview.value ?? [...options.ids()])

  function reset(): void {
    dragging.value = undefined
    preview.value = undefined
  }

  function start(id: string, event: DragEvent): void {
    if (!options.enabled()) {
      event.preventDefault()
      return
    }
    event.dataTransfer?.setData('text/plain', id)
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
    dropped = false
    // Erst nach dem Start entsteht die Lücke, sonst nimmt der Browser sie als Bild der gezogenen Karte.
    requestAnimationFrame(() => {
      dragging.value = id
      preview.value = [...options.ids()]
    })
  }

  function over(id: string, event: DragEvent): void {
    const from = dragging.value
    if (!from || !preview.value) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    if (id === from) return
    const list = preview.value
    const at = list.indexOf(from)
    const to = list.indexOf(id)
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const lower = event.clientY > box.top + box.height / 2
    if ((at < to && !lower) || (at > to && lower)) return
    preview.value = moved(list, from, to)
  }

  function allow(event: DragEvent): void {
    if (dragging.value) event.preventDefault()
  }

  function drop(event: DragEvent): void {
    const id = dragging.value
    const next = preview.value
    if (!id || !next) return
    event.preventDefault()
    dropped = true
    reset()
    if (next.join() !== options.ids().join()) options.commit(next, id)
  }

  function end(): void {
    if (!dropped) reset()
  }

  /** Für den Zustand „mitten im Ziehen“ des Clickdummys: ein Bild, das kein Hash halten kann. */
  function freeze(id: string, to: number): void {
    dragging.value = id
    preview.value = moved(options.ids(), id, to)
  }

  return { dragging, order, start, over, allow, drop, end, freeze, reset }
}
