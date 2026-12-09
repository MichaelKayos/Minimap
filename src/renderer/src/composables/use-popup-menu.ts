import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { useOverlay } from './use-overlay'

/**
 * Ein kleines Menü an einem Knopf, etwa „Neues Ticket ▾“ oder das Statuswort in
 * den Ticket-Details: offen oder zu, Schließen mit oder ohne Fokus zurück auf den
 * Knopf, und ein Klick daneben schließt es. Offen liegt es im Stapel der
 * Overlays (technik/137).
 *
 * `root` umfasst Knopf und Menü, `toggle` ist der Knopf.
 */
export function usePopupMenu(
  root: Ref<HTMLElement | undefined>,
  toggle: Ref<HTMLButtonElement | undefined>
): { open: Ref<boolean>; hide: (returnFocus: boolean) => void } {
  const open = ref(false)
  useOverlay('menu', () => open.value)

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
