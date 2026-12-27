import { ref, watch } from 'vue'

/**
 * Eine Fläche, auf die man Dateien zieht (Terminal einer Session, Shell): `over` hebt sie
 * hervor, solange etwas darüber schwebt, das sie annimmt (`takes`). Erst das Abfangen in
 * `dragOver` erlaubt das Loslassen; `dropped` bekommt, was losgelassen wurde. Endet ein Zug
 * woanders (`dragging` fällt zurück), geht die Hervorhebung mit. `effect` ist das Zeichen am Zeiger und muss zu dem
 * passen, was der Zug erlaubt.
 */
export function useDropSurface(
  takes: (event: DragEvent) => boolean,
  dropped: (transfer: DataTransfer | null) => void,
  dragging: () => unknown,
  effect: 'copy' | 'move' = 'copy'
) {
  const over = ref(false)

  function dragOver(event: DragEvent): void {
    if (!takes(event)) return
    event.preventDefault()
    event.dataTransfer!.dropEffect = effect
    over.value = true
  }

  /** Ein Wechsel auf ein Kind der Fläche ist kein Verlassen. */
  function dragLeave(event: DragEvent): void {
    const surface = event.currentTarget
    const next = event.relatedTarget
    const inside = surface instanceof HTMLElement && next instanceof Node && surface.contains(next)
    if (!inside) over.value = false
  }

  /** Nimmt die Fläche den Zug an, gehört er ihr: kein Öffnen der Datei durch den Browser. */
  function drop(event: DragEvent): void {
    over.value = false
    const taken = takes(event)
    if (taken) event.preventDefault()
    if (taken) dropped(event.dataTransfer)
  }

  watch(dragging, (now) => {
    if (!now) over.value = false
  })

  return { over, dragOver, dragLeave, drop }
}
