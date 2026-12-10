/**
 * Grenzen je Fenster: Links nach draußen und Fehler der Oberfläche. Was ein
 * Fenster selbst nicht darf (Navigation, neue Fenster), steht in
 * `adapters/electron/page-guards.ts`.
 */
import { externalUrl } from './external-url'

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
