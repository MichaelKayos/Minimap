/**
 * Die Wörter des Programms `minimap` (agenten-zugriff/16): Hilfe, dazu der eine Grund, den nur sie
 * gibt; die übrigen Gründe stehen in `agentReasons`. Die
 * Beschreibungen der Befehle kommen aus dem Katalog der Agenten-API (englisch, für das Modell), nicht von hier.
 */
export const agentCli = {
  usage: 'Aufruf',
  commands: 'Befehle',
  options: 'Optionen',
  none: 'keine',
  fixed: {
    json: 'Antwort als eine Zeile JSON',
    folder: 'Ordner des Aufrufs (Vorgabe: Arbeitsordner)',
    out: 'Bild in diese Datei, - für stdout',
    help: 'Hilfe'
  },
  /** Das Bild ließ sich nicht in die Datei aus `--out` schreiben. */
  reasons: { 'out-failed': 'Bild nicht geschrieben' }
}
