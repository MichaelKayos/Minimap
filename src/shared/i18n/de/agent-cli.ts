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
  input: 'Eingabe',
  example: 'Beispiel',
  quoting:
    'So in einer POSIX-Shell. In cmd.exe außen " statt \' und innen \\" statt ", in Windows PowerShell 5.1 nur innen \\" statt ".',
  fixed: {
    body: 'Ganze Eingabe als ein JSON-Objekt statt der Flags',
    json: 'Antwort als eine Zeile JSON',
    folder: 'Ordner des Aufrufs (Vorgabe: Arbeitsordner)',
    out: 'Bild in diese Datei, - für stdout',
    help: 'Hilfe'
  },
  /** Das Bild ließ sich nicht in die Datei aus `--out` schreiben. */
  reasons: { 'out-failed': 'Bild nicht geschrieben' }
}
