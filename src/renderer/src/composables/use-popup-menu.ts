import { nextTick, ref, type Ref } from 'vue'
import { useDomEvent } from './use-dom-event'
import { menuKey, menuToggleKey } from '../menus/menu-keyboard'
import { useOverlay } from './use-overlay'

type OpenFocus = 'current' | 'last'

interface PopupMenuOptions {
  items: () => HTMLElement[]
  /** Öffnet das Menü von der Tastatur aus. */
  show: (focus: OpenFocus) => void
  /** Buchstaben springen (Vorgabe: ja). */
  letters?: boolean
  /** Der Zustand offen oder zu, wenn ihn noch jemand liest oder setzt (ohne: eigener). */
  open?: Ref<boolean>
}

/**
 * Ein kleines Menü an einem Knopf, etwa „Neues Ticket ▾“ oder das Statuswort in
 * den Ticket-Details: offen oder zu, Schließen mit oder ohne Fokus zurück auf den
 * Knopf, und ein Klick daneben schließt es. Offen liegt es im Stapel der
 * Overlays (user-interface/03). Tasten wie im Kontextmenü (`menuKey`).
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
  const open = options.open ?? ref(false)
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
    if (open.value && root.value && !root.value.contains(event.target as Node)) hide(false)
  }
  useDomEvent('document', 'pointerdown', outside, { capture: true })

  return { open, hide, onToggleKey, onMenuKey }
}

/**
 * Ein Knopf mit einem kleinen Menü aus wenigen Einträgen, ohne Buchstabensprung: die Refs für
 * Vorlage und Menü und `show`, das öffnet, optional neben den Knopf legt und den ersten Eintrag
 * fokussiert (Tastatur). Für „Neues Ticket ▾“ und „⋯“ im Feature Backlog.
 */
export function useButtonMenu(place?: (menu: HTMLElement | undefined, toggle: HTMLButtonElement | undefined) => void) {
  const root = ref<HTMLElement>()
  const toggle = ref<HTMLButtonElement>()
  const items = ref<HTMLButtonElement[]>([])
  const menu = ref<HTMLElement>()
  const popup = usePopupMenu(root, toggle, { items: () => items.value, show: () => void show(true), letters: false })

  async function show(focusFirst: boolean): Promise<void> {
    popup.open.value = true
    await nextTick()
    place?.(menu.value, toggle.value)
    if (focusFirst) items.value[0]?.focus()
  }

  return { root, toggle, items, menu, show, ...popup }
}
