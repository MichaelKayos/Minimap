/**
 * Die Tastatur eines Dialogs mit Formular, wie in „Neue Session“ (`dialog-keys.ts`): Strg/Cmd+Enter bestätigt wie ein
 * Klick auf den Knopf, Enter allein bestätigt nie. Esc übernimmt `ModalDialog`. Für `WorkflowDialog` und Dialoge,
 * die `ModalDialog` selbst rahmen (workflows/32).
 */
import { appShortcut } from '../app/shortcut'
import { dialogKey } from './dialog-keys'

/** Die Tasten an „Abbrechen“ und am bestätigenden Knopf: `<kbd>{{ keys.cancel }}</kbd>`. */
export const dialogShortcuts = () => ({ cancel: 'Esc', submit: appShortcut.label('Enter') })

export function submitOnShortcut(event: KeyboardEvent, form: HTMLFormElement | null | undefined, busy = false): void {
  const { key, ctrlKey, metaKey, repeat, isComposing } = event
  const target = event.target instanceof Element ? event.target : null
  const action = dialogKey({ key, ctrlKey, metaKey, repeat, isComposing, target }, appShortcut.modifier, busy)
  if (action === 'pass') return
  event.preventDefault()
  if (action !== 'submit') return
  // Wie ein Klick auf den Knopf: Ist er gesperrt, geschieht nichts.
  const submit = form?.querySelector<HTMLButtonElement>('button[type="submit"]')
  if (submit && !submit.disabled) form?.requestSubmit(submit)
}
