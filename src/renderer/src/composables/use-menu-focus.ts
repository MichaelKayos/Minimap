/**
 * Wohin der Fokus nach einem Kontextmenü geht: zurück an den Knopf oder die
 * Zeile, die es öffnete. Nicht, wenn die Wahl einen Dialog geöffnet oder die
 * Ansicht gewechselt hat (der Öffner ist dann weg): Dort bleibt der Fokus.
 */
import { nextTick } from 'vue'
import { useOverlaysStore } from '../stores/overlays'

/** Gibt den Fokus nach dem nächsten Zeichnen an `opener` zurück, wenn kein Dialog offen ist und es ihn noch gibt. */
export function focusMenuOpener(opener: () => HTMLElement | undefined): void {
  const overlays = useOverlaysStore()
  void nextTick(() => {
    const target = opener()
    if (target?.isConnected && !overlays.has('dialog')) target.focus()
  })
}
