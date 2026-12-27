/**
 * Ordnen per Ziehen (workflow-board/61, Q104, „Karten machen Platz“): Während
 * des Ziehens ordnet sich die Liste live neu, die gezogene Karte bleibt als
 * Lücke an ihrer neuen Stelle. Erst das Ablegen schreibt; Esc oder Loslassen
 * außerhalb nimmt zurück. Bis das Schreiben fertig ist, bleibt die neue Folge
 * stehen; scheitert es, springt die Karte zurück (die Folge kommt wieder aus
 * `ids`). Natives HTML5-Ziehen, die Bewegung zeigt `TransitionGroup`.
 */
import { computed, ref } from 'vue'
import { draggedOver } from '../workflow/reorder'

interface ReorderOptions {
  /** Die geltende Folge (aus der Konfiguration). */
  ids: () => readonly string[]
  /** Ziehen erlaubt (aus bei aktiver Suche). */
  enabled: () => boolean
  /** Schreibt die neue Folge; `true`, wenn sie gilt. */
  commit: (next: string[], id: string) => Promise<boolean>
}

/** Ein eigener Typ: Felder, Terminal und Sessions nehmen eine gezogene Karte nicht als Text. */
const DRAG_TYPE = 'application/x-minimap-priority'

export function useReorder(options: ReorderOptions) {
  /** Die gezogene Karte, sobald das Ziehen begonnen hat. */
  let source: string | undefined
  /** Die gezogene Karte als Lücke (`lifted`), erst nach dem Start gezeigt. */
  const dragging = ref<string>()
  /** Die Folge während des Ziehens. */
  const preview = ref<string[]>()
  /** Die Folge, bis das Schreiben fertig ist; die letzte Bewegung zählt. */
  const pending = ref<string[]>()
  let moves = 0
  let dropped = false

  const order = computed(() => preview.value ?? pending.value ?? [...options.ids()])

  function reset(): void {
    source = undefined
    dragging.value = undefined
    preview.value = undefined
  }

  /** Eine neue Folge schreiben; sie steht sofort da und bleibt, wenn das Schreiben gelingt. */
  async function move(next: string[], id: string): Promise<boolean> {
    const mine = ++moves
    pending.value = next
    const ok = await options.commit(next, id).catch(() => false)
    if (mine === moves) pending.value = undefined
    return ok
  }

  function start(id: string, event: DragEvent): void {
    if (!options.enabled()) {
      event.preventDefault()
      return
    }
    event.dataTransfer?.setData(DRAG_TYPE, id)
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
    dropped = false
    source = id
    preview.value = [...order.value]
    // Erst nach dem Start entsteht die Lücke, sonst nimmt der Browser sie als Bild der gezogenen Karte.
    requestAnimationFrame(() => {
      if (source === id) dragging.value = id
    })
  }

  function over(id: string, event: DragEvent): void {
    const from = source
    if (!from || !preview.value) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const next = draggedOver(preview.value, from, id, event.clientY > box.top + box.height / 2)
    if (next) preview.value = next
  }

  /** Auf der Liste selbst: Ablegen erlaubt, solange gezogen wird. */
  function allow(event: DragEvent): void {
    if (source) event.preventDefault()
  }

  function drop(event: DragEvent): void {
    const id = source
    const next = preview.value
    if (!id || !next) return
    event.preventDefault()
    dropped = true
    const changed = next.join('\n') !== options.ids().join('\n')
    if (changed) pending.value = next
    reset()
    if (changed) void move(next, id)
  }

  /** Ende des Ziehens: ohne Ablegen (Esc, außerhalb) zurück. */
  function end(): void {
    if (!dropped) reset()
  }

  return { dragging, order, move, start, over, allow, drop, end }
}
