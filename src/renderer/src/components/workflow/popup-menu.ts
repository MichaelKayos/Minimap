/**
 * Ein kleines Menü an einem Knopf („Neues Ticket ▾“, Statuswort): offen oder
 * zu, Schließen mit oder ohne Fokus zurück an den Knopf, und ein Klick
 * daneben schließt es. Die Tasten entscheidet `menu-keys.ts`.
 */
import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

export function usePopupMenu(root: Ref<HTMLElement | undefined>, toggle: Ref<HTMLButtonElement | undefined>): {
  open: Ref<boolean>
  hide: (returnFocus: boolean) => void
} {
  const open = ref(false)

  function hide(returnFocus: boolean): void {
    if (!open.value) return
    open.value = false
    if (returnFocus) toggle.value?.focus()
  }

  /** Ein Klick daneben schließt das Menü. */
  function outside(event: PointerEvent): void {
    if (root.value && !root.value.contains(event.target as Node)) hide(false)
  }
  watch(open, (now) => {
    if (now) document.addEventListener('pointerdown', outside, true)
    else document.removeEventListener('pointerdown', outside, true)
  })
  onBeforeUnmount(() => document.removeEventListener('pointerdown', outside, true))

  return { open, hide }
}
