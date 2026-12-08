/**
 * Was ein Klick auf einen Link in gerendertem Markdown tut. Ein Link darf das
 * Fenster nie wegführen. Nur Adressen aus dem Netz haben ein Ziel; die gibt der
 * Hauptprozess nach eigener Prüfung an den Browser.
 */

/**
 * `handled`: Der Klick gehört dem Link, die Standardaktion entfällt. `open`: Diese
 * Adresse geht an den Browser; nur bei einem normalen Klick, nicht bei der mittleren Taste.
 */
export function followLinkAction(
  link: { getAttribute(name: string): string | null } | null,
  eventType: string
): { handled: boolean; open?: string } {
  if (!link) return { handled: false }
  const address = link.getAttribute('href')
  return eventType === 'click' && address ? { handled: true, open: address } : { handled: true }
}
