/**
 * Das Kontextmenü an den Zeilen einer Seitenleiste (Studio: Prototypen und
 * Designsysteme). `useAnchoredMenu` gehört in die Liste: welches Menü offen
 * ist, wo, und wohin der Fokus beim Schließen zurückgeht. Was die Zeile meldet,
 * entscheidet das reine Modul `src/renderer/src/menus/row-menu-keys.ts`.
 */
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { focusMenuOpener } from './use-menu-focus'

/** Ein offenes Menü: `target` ist die Zeile, `null` das Menü am Plus; `id` erneuert das Menü bei jedem Öffnen. */
interface AnchoredMenu {
  id: number
  target: string | null
  x: number
  y: number
}

/**
 * Das eine Kontextmenü einer Liste: öffnen an einer Stelle oder unter einem
 * Knopf, schließen mit Fokus zurück; `menuRow` ist die Zeile aus `rows`, an
 * der es offen ist.
 */
export function useAnchoredMenu<Row extends { id: string }>(
  rows: () => readonly Row[]
): {
  menu: Ref<AnchoredMenu | undefined>
  menuRow: ComputedRef<Row | undefined>
  showMenu: (target: string | null, x: number, y: number, opener: HTMLElement) => void
  showMenuBelow: (target: string | null, button: HTMLElement) => void
  closeMenu: (restoreFocus: boolean) => void
} {
  const menu = ref<AnchoredMenu>()
  let menuCount = 0
  let menuOpener: HTMLElement | undefined

  function showMenu(target: string | null, x: number, y: number, opener: HTMLElement): void {
    menuOpener = opener
    menu.value = { id: ++menuCount, target, x, y }
  }

  function showMenuBelow(target: string | null, button: HTMLElement): void {
    const box = button.getBoundingClientRect()
    showMenu(target, box.left, box.bottom + 4, button)
  }

  function closeMenu(restoreFocus: boolean): void {
    menu.value = undefined
    if (restoreFocus) focusMenuOpener(() => menuOpener)
  }

  const menuRow = computed(() => rows().find(({ id }) => id === menu.value?.target))

  return { menu, menuRow, showMenu, showMenuBelow, closeMenu }
}
