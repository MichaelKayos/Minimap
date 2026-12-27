/**
 * Erklärende Tooltips der eingebetteten Dialogteile entfallen (Entscheidung 8; Critique Runde 2, F16). Knöpfe behalten
 * ihren Titel, er nennt die Aktion. Beim Bau entfallen die Titel in den Teilen selbst; im Clickdummy entfernt sie ein
 * Beobachter, damit sie auch nach einem Neuzeichnen fehlen.
 */
export function withoutTooltips(root: HTMLElement | null | undefined): void {
  if (!root) return
  const strip = (): void => {
    for (const element of root.querySelectorAll('[title]:not(button)')) element.removeAttribute('title')
  }
  strip()
  new MutationObserver(strip).observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] })
}
