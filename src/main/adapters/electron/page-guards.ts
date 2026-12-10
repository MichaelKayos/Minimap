/**
 * Was ein Fenster der App nicht darf: weg von seiner Seite oder ein neues
 * Fenster öffnen (A2, A12). Ohne Import von Electron, damit es sich prüfen lässt;
 * `windows.ts` hängt es an jedes Fenster.
 */

/**
 * Nie weg von der App, etwa über eine abgelegte Datei oder einen Link aus
 * einer Vorschau. Neu laden darf die Seite sich selbst.
 */
export function mayNavigate(target: string, current: string): boolean {
  return target === current
}

/** Ein Fenster der App öffnet nie ein weiteres Fenster; Links gehen über `app.openExternal`. */
export function denyWindowOpen(): { action: 'deny' } {
  return { action: 'deny' }
}
