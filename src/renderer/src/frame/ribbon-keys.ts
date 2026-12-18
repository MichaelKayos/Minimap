import type { RibbonArea } from '../../../shared/ribbon-areas'
import { focusNextEntry } from '../menus/roving-focus'

interface RibbonKeyInputs {
  /** Alle Knöpfe des Ribbons, oben nach unten. */
  buttons: () => HTMLButtonElement[]
  /** Die sichtbaren Bereiche; nur sie haben ein Menü. */
  visible: () => readonly RibbonArea[]
}

interface RibbonKeyServices {
  /** Öffnet das Menü (`useRibbonMenu().open`); ohne Einträge bleibt es zu. */
  open: (area: RibbonArea | undefined, x: number, y: number) => void
  /** Schließt das Menü und nennt den Bereich, an dem es stand. */
  close: () => RibbonArea | undefined
  /** Wartet, bis die Oberfläche gezeichnet ist (`nextTick`). */
  rendered: () => Promise<void>
}

/**
 * Tasten und Kontextmenü des Ribbons (app-rahmen/65, 77; aus AppRibbon.vue gezogen, infrastructure/27):
 * Pfeil hoch und runter, Pos1 und Ende laufen reihum über alle Knöpfe; die Kontextmenü-Taste und
 * Umschalt+F10 öffnen das Menü am Knopf mit dem Fokus. Nach dem Menü kehrt der Fokus zum Bereich
 * zurück, ist er nun ausgeblendet, zum Knopf an seiner Stelle.
 */
export function ribbonKeys(inputs: RibbonKeyInputs, services: RibbonKeyServices) {
  /** Der Knopf, an dem das Menü per Tastatur aufging oder unter dem Zeiger lag. */
  let menuAt = 0
  const buttonOf = (area: RibbonArea | undefined): HTMLButtonElement | undefined =>
    inputs.buttons().find(({ id }) => id === `ribbon-${area}`)

  function showMenu(target: EventTarget | null, x: number, y: number): void {
    const button = (target as Element | null)?.closest('button')
    menuAt = Math.max(
      0,
      inputs.buttons().findIndex((one) => one === button)
    )
    services.open(
      inputs.visible().find((area) => button?.id === `ribbon-${area}`),
      x,
      y
    )
  }

  async function onMenuClose(restoreFocus: boolean): Promise<void> {
    const area = services.close()
    if (!restoreFocus) return
    await services.rendered()
    ;(buttonOf(area) ?? inputs.buttons()[menuAt])?.focus()
  }

  function onKey(event: KeyboardEvent): void {
    if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
      event.preventDefault()
      const box = (event.target as HTMLElement).getBoundingClientRect()
      showMenu(event.target, box.left, box.bottom)
      return
    }
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    // Im Ribbon laufen die Pfeile reihum.
    focusNextEntry(event, inputs.buttons(), event.target as HTMLElement, true)
  }

  return { buttonOf, showMenu, onMenuClose, onKey }
}
