/**
 * Das Panel „Prototyp“ über modalen Dialogen der App (user-interface/17): Solange ein `<dialog>` modal offen ist, macht der
 * Browser alles außerhalb inert, auch das Panel. Es zieht darum in den obersten offenen Dialog (dort bleibt es
 * `position: fixed` am Rand des Fensters) und, sobald er schließt oder verschwindet, zurück an den Body.
 */

/** Der oberste offene Dialog: der letzte im Dokument, denn die App hängt einen neuen hinter die älteren. */
function topDialog(): HTMLDialogElement | undefined {
  return [...document.querySelectorAll('dialog[open]')].findLast(
    (dialog): dialog is HTMLDialogElement => dialog instanceof HTMLDialogElement
  )
}

/** Hält das Panel bedienbar; gibt das Abmelden zurück. */
export function keepPanelReachable(panel: HTMLElement): () => void {
  // Ob das Panel gerade in einem Dialog steht. Verschwindet es sonst, hat es jemand anderes entfernt (etwa das
  // Aushängen des Clickdummys); dann bleibt es weg und die Beobachtung endet.
  let inDialog = false
  const place = (): void => {
    if (!panel.isConnected && !inDialog) return observer.disconnect()
    const host = topDialog() ?? document.body
    inDialog = host !== document.body
    if (panel.parentElement !== host) host.append(panel)
  }
  const observer = new MutationObserver(place)
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] })
  place()
  return () => observer.disconnect()
}
