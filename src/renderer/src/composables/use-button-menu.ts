/** Ein `ContextMenu` an einem Knopf: wo es aufgeht, und dass der Fokus danach zum Knopf zurückkehrt. */
import { ref, type Ref } from 'vue'

export function useButtonMenu(button: Readonly<Ref<HTMLElement | null>>) {
  const at = ref<{ x: number; y: number }>()
  function toggle(): void {
    const box = button.value?.getBoundingClientRect()
    at.value = at.value || !box ? undefined : { x: box.left, y: box.bottom + 4 }
  }
  function close(restoreFocus: boolean): void {
    at.value = undefined
    if (restoreFocus) button.value?.focus()
  }
  return { at, toggle, close }
}
