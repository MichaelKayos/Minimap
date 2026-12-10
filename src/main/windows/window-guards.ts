/**
 * Was ein Fenster der App nicht darf: weg von seiner Seite oder ein neues
 * Fenster öffnen. Ohne Electron, damit es sich prüfen lässt.
 */
import { externalUrl } from '../../shared/external-url'

/**
 * Nie weg von der App, etwa über eine abgelegte Datei oder einen Link aus
 * einer Vorschau. Neu laden darf die Seite sich selbst.
 */
export function mayNavigate(target: string, current: string): boolean {
  return target === current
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
