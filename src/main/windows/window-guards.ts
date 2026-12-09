/**
 * Was ein Fenster der App nicht darf: weg von seiner Seite oder ein neues
 * Fenster öffnen. Ohne Electron, damit es sich prüfen lässt.
 */
import { ticketOf } from '../../shared/preview-frame'
import { externalUrl } from './external-url'

/**
 * Nie weg von der App, etwa über eine abgelegte Datei oder einen Link aus
 * einer Vorschau. Neu laden darf die Seite sich selbst.
 */
export function mayNavigate(target: string, current: string): boolean {
  return target === current
}

/**
 * Was ein Unterrahmen darf, etwa die gerenderte HTML-Vorschau (html-vorschau 4.3):
 * nur zur Adresse eines gültigen Tickets. `http`/`https` ohne Zugangsdaten wird
 * zur Anfrage an die Oberfläche; geöffnet wird daraus nichts. Alles andere verfällt.
 */
type FrameNavigation = { action: 'allow' } | { action: 'ask'; address: string } | { action: 'deny' }

export function frameNavigation(target: string, isTicket: (ticket: string) => boolean): FrameNavigation {
  const ticket = ticketOf(target)
  if (ticket !== undefined) return isTicket(ticket) ? { action: 'allow' } : { action: 'deny' }
  const address = externalUrl(target)
  return address === undefined ? { action: 'deny' } : { action: 'ask', address }
}

/** Links je Fenster und Zeitfenster. Ein Mensch klickt selten öfter. */
export const LINKS_PER_WINDOW = { limit: 5, windowMs: 10_000 }

/** Fehler der Oberfläche je Fenster und Minute; eine Schleife bremst sonst den Hauptprozess. */
export const UI_ERRORS_PER_WINDOW = { limit: 20, windowMs: 60_000 }

/**
 * Links aus Terminal und Vorschau öffnet der Browser, nie ein Fenster der App.
 * Nur http und https, ohne Zugangsdaten (A2).
 */
export function openOutside(
  url: string,
  openExternal: (address: string) => void,
  mayOpen: () => boolean = () => true
): void {
  const address = externalUrl(url)
  // Gedrosselt: Eine Schleife mit `app.openExternal` öffnet sonst unzählige Tabs (Nachlauf 01).
  if (address && mayOpen()) openExternal(address)
}

/** Ein Fenster der App öffnet nie ein weiteres Fenster; Links gehen über `app.openExternal`. */
export function denyWindowOpen(): { action: 'deny' } {
  return { action: 'deny' }
}
