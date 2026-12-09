import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { menuKey, menuToggleKey } from '../shell/menu-keyboard'
import { useOverlay } from './use-overlay'

type OpenFocus = 'current' | 'last'

interface PopupMenuOptions {
  items: () => HTMLElement[]
  /** Öffnet das Menü von der Tastatur aus. */
  show: (focus: OpenFocus) => void
  /** Buchstaben springen (Vorgabe: ja). */
  letters?: boolean
}

/**
 * Ein kleines Menü an einem Knopf, etwa „Neues Ticket ▾“ oder das Statuswort in
 * den Ticket-Details: offen oder zu, Schließen mit oder ohne Fokus zurück auf den
 * Knopf, und ein Klick daneben schließt es. Offen liegt es im Stapel der
 * Overlays (technik/137). Tasten wie im Kontextmenü (`menuKey`).
 *
 * `root` umfasst Knopf und Menü, `toggle` ist der Knopf.
 */
export function usePopupMenu(
  root: Ref<HTMLElement | undefined>,
  toggle: Ref<HTMLButtonElement | undefined>,
  options: PopupMenuOptions
): {
  open: Ref<boolean>
  hide: (returnFocus: boolean) => void
  onToggleKey: (event: KeyboardEvent) => void
  onMenuKey: (event: KeyboardEvent) => void
} {
  const open = ref(false)
  useOverlay('menu', () => open.value)

  function hide(returnFocus: boolean): void {
    if (!open.value) return
    open.value = false
    if (returnFocus) toggle.value?.focus()
  }

  function onToggleKey(event: KeyboardEvent): void {
    const focus = menuToggleKey(event.key)
    if (!focus) return
    event.preventDefault()
    options.show(focus)
  }

  function onMenuKey(event: KeyboardEvent): void {
    const items = options.items()
    const words = options.letters === false ? undefined : items.map((item) => item.textContent?.trim() ?? '')
    const action = menuKey(event, items.indexOf(document.activeElement as HTMLElement), items.length, words)
    if (!action) return
    if (action.kind === 'leave') return hide(false)
    event.preventDefault()
    if (action.kind === 'close') {
      event.stopPropagation()
      hide(true)
    } else items[action.index]?.focus()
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

  return { open, hide, onToggleKey, onMenuKey }
}
