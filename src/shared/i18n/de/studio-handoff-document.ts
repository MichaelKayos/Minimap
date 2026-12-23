/** Auftragsdateien können auch ohne Studio-Oberfläche gelesen werden. */
export const handoffDocument = {
  designSystem: (path: string) => `Designsystem: \`${path}\`, verbindlich`,
  designRule: 'Nutze für Farben, Schrift, Abstände und Radien nur die `--ds-*`-Variablen des Designsystems.',
  applyInstruction: (path: string) =>
    `Übernimm die Leitlinien und Komponenten des Designsystems \`${path}\` in diesen Prototyp: Passe Aufbau, Komponenten und Zustände an die Leitlinien an. Nutze für Farben, Schrift, Abstände und Radien nur die \`--ds-*\`-Variablen aus dem Block \`<style data-design-system>\`; ändere diesen Block nicht, Minimap setzt ihn.`,
  applyHint: 'Schreibe hier kurz, was du übernommen hast und was offen bleibt.',
  title: (name: string) => `Auftrag: ${name}`,
  prototype: (name: string, source: string) => `Prototyp: ${name} (${source})`,
  prototypeWithout: (name: string) => `Prototyp: ${name}`,
  instruction: 'Anweisung',
  notes: 'Rückmeldungen',
  result: 'Ergebnis',
  resultHint:
    'Schreibe hier je Rückmeldung unter `### <ID>` die Zeilen `- Änderung:`, `- Dateien:`, `- Prüfung:` und `- Offen:`.',
  toolHint:
    'Melde dein Ergebnis je Rückmeldung mit dem Werkzeug `report_result` des Servers „studio“; ändere diese Datei nicht.',
  fields: { change: 'Änderung', files: 'Dateien', check: 'Prüfung', open: 'Offen' },
  commit: 'Committe diese Auftragsdatei mit deiner Arbeit.',
  area: (width: number, height: number) => `Bereich ${width} × ${height}`,
  target: (role: string, name: string) => `${role} „${name}“`,
  more: (count: number) => `und ${count} weitere`,
  viewport: (width: number, height: number) => `${width} × ${height}`,
  prompt: (path: string) => `Bearbeite den Auftrag ${path}`
}
