import { trapTab } from '../menus/focus-trap'
import type { PickerChoice } from './session-picker'

interface PickerKeyInputs {
  popup: () => HTMLElement | null | undefined
  /** Der Knopf, der das Popup geöffnet hat; ohne ihn das fokussierte Element beim Öffnen. */
  opener: () => HTMLElement | undefined
  /** Das Popup ist offen und wird nicht gerade gezogen (`drag.picker === 'open'`). */
  open: () => boolean
  /** Nach dem Schließen ist kein Popup mehr offen (`drag.pickerOpen`). */
  stillOpen: () => boolean
  /** Die Wahl, die beim Öffnen gleich gilt (`onlyChoice`). */
  only: () => PickerChoice | undefined
  pick: (choice: PickerChoice) => Promise<void>
  chooseByArrow: (event: KeyboardEvent) => void
}

interface PickerKeyServices {
  close: () => void
  /** Wartet, bis die Oberfläche nach dem Schließen gezeichnet ist (`nextTick`). */
  rendered: () => Promise<void>
}

/**
 * Tasten und Fokus des Popups „Daneben“ (aus SessionPicker.vue gezogen, infrastructure/27): Tab bleibt
 * im Popup, Esc schließt es, die Pfeiltasten wählen die Seite. Beim Öffnen bekommt das Popup den
 * Fokus, beim Schließen bekommt ihn der Auslöser zurück, wenn er noch im Dokument steht.
 */
export function pickerKeys(inputs: PickerKeyInputs, services: PickerKeyServices) {
  let restoreTarget: HTMLElement | undefined

  async function dismiss(): Promise<void> {
    services.close()
    await services.rendered()
    if (!inputs.stillOpen() && restoreTarget?.isConnected) restoreTarget.focus({ preventScroll: true })
  }

  function onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || !inputs.open()) return
    if (event.key === 'Tab') return trapTab(inputs.popup(), event)
    if (event.key !== 'Escape') return inputs.chooseByArrow(event)
    event.preventDefault()
    void dismiss()
  }

  /** Beim Einhängen: Auslöser merken, dann wählen oder das Popup fokussieren. */
  function opened(active: HTMLElement | undefined): void {
    restoreTarget = inputs.opener() ?? active
    const only = inputs.only()
    if (only) return void inputs.pick(only)
    inputs.popup()?.focus({ preventScroll: true })
  }

  return { dismiss, onKeydown, opened }
}
