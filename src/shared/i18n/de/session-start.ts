/**
 * Eine Session aus einem Formular starten, am Rechner („In neuem Chat fortsetzen“) wie auf dem Handy: Die Kataloge
 * `native-continuation.ts` und `remote.ts` übernehmen diese Wörter, damit beide dasselbe sagen.
 */
export const sessionStart = {
  prompt: 'Auftrag',
  placeholder: 'Nachricht an den Agenten',
  mainFolder: 'Hauptordner',
  start: 'Session starten',
  starting: 'Startet …',
  /** Warum aus Auftrag und Verlauf keine erste Nachricht wurde. */
  reasons: {
    empty: 'Auftrag fehlt',
    'too-large': 'Auftrag zu lang',
    'no-history': 'Verlauf nicht lesbar'
  }
}
