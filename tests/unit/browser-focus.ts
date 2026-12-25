/** Der Fokus eines modalen `<dialog>` wie im Browser, für Tests der Rückgabe (oberflaechen-architektur/74). */
import { vi } from 'vitest'

/** happy-dom merkt sich den Fokus nicht; der Browser tut es bei `showModal` und gibt ihn bei `close` zurück. */
export function browserFocus(): void {
  const openers = new WeakMap<HTMLDialogElement, Element | null>()
  const { showModal, close } = HTMLDialogElement.prototype
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) {
    openers.set(this, document.activeElement)
    showModal.call(this)
    this.querySelector('button')?.focus()
  })
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (this: HTMLDialogElement) {
    const opener = this.open ? openers.get(this) : undefined
    close.call(this)
    if (opener instanceof HTMLElement) opener.focus()
  })
}
