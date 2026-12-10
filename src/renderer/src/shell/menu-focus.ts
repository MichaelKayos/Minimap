/**
 * Wohin der Fokus nach einem Kontextmenü geht: zurück an den Knopf oder die
 * Zeile, die es öffnete. Nicht, wenn die Wahl einen Dialog geöffnet oder die
 * Ansicht gewechselt hat (der Öffner ist dann weg): Dort bleibt der Fokus.
 */
import { nextTick } from 'vue'

/** Gibt den Fokus nach dem nächsten Zeichnen an `opener` zurück, wenn kein Dialog offen ist und es ihn noch gibt. */
export function focusMenuOpener(opener: () => HTMLElement | undefined): void {
  void nextTick(() => {
    const target = opener()
    if (target?.isConnected && !document.querySelector('dialog[open]')) target.focus()
  })
}
