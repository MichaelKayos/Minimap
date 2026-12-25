import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'

/**
 * Was über der Ansicht liegen kann: ein `<dialog>` (über `ModalDialog.vue`), ein
 * Menü, die Dateisuche und das Popup mit dem Raster der Sessions.
 */
export type OverlayKind = 'dialog' | 'menu' | 'search' | 'picker'

export interface OpenOverlay {
  readonly id: number
  readonly kind: OverlayKind
}

/**
 * Der Stapel der offenen Overlays (user-interface/03): Wer zuletzt aufging, liegt oben
 * und bekommt die Tasten. Jeder Dialog, jedes Menü und jede Suche meldet sich mit
 * `useOverlay` an und ab; Tasten am Fenster fragen über `useWindowKey`.
 */
export const useOverlaysStore = defineStore('overlays', () => {
  const stack = shallowRef<readonly OpenOverlay[]>([])
  /**
   * Derselbe Stand, ohne Vue mitzuteilen, dass er gelesen wird. Ein Menü meldet
   * sich ab, während Vue die Komponente darüber neu zeichnet; läse `close` dabei
   * `stack.value`, hinge die Komponente vom Stapel ab und zeichnete sich bei jeder
   * Änderung neu, ohne Ende (⋯ eines Feldes, wenn sich die Anordnung ändert).
   */
  let current: readonly OpenOverlay[] = []
  let last = 0
  const top = computed(() => stack.value.at(-1))
  /** Irgendein Overlay liegt über der Ansicht. */
  const covered = computed(() => stack.value.length > 0)

  function open(kind: OverlayKind): OpenOverlay {
    const overlay = { id: ++last, kind }
    stack.value = current = [...current, overlay]
    return overlay
  }

  function close(overlay: OpenOverlay): void {
    stack.value = current = current.filter(({ id }) => id !== overlay.id)
  }

  /** Liegt eines dieser Arten offen? */
  const has = (...kinds: OverlayKind[]): boolean => stack.value.some(({ kind }) => kinds.includes(kind))

  /**
   * Das oberste Overlay, als die Taste ankam. Ein Menü schließt bei Esc schon in
   * seinem eigenen Zuhörer; für die Zuhörer danach zählt trotzdem der Stand
   * davor, sonst nähme die Ansicht darunter dasselbe Esc noch einmal.
   * Den Stand hält der erste Zuhörer im Erfassen fest (`useWindowKey`).
   */
  const atKey = new WeakMap<Event, OpenOverlay | null>()
  function topAt(event: Event): OpenOverlay | undefined {
    if (!atKey.has(event)) atKey.set(event, top.value ?? null)
    return atKey.get(event) ?? undefined
  }

  return { stack, top, covered, open, close, has, topAt }
})
