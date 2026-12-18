export const pointEvidence = {
  add: 'Beleg anhängen',
  text: 'Textbeleg',
  save: 'Text speichern',
  pick: 'Dateien auswählen …',
  drop: 'Dateien ablegen oder einfügen',
  download: 'Herunterladen',
  point: 'Prüfpunkt',
  objection: 'Beanstandung',
  target: 'Bezug',
  reason: {
    size: 'Datei leer oder größer als 10 MB',
    count: 'Höchstens fünf Bilder pro Prüfpunkt',
    invalid: 'Datei oder Bezug ungültig',
    failed: 'Beleg nicht gespeichert',
    changed: 'Datei geändert',
    missing: 'Datei fehlt'
  },
  remove: (name: string) => 'Entfernen · ' + name,
  count: (n: number) => (n === 1 ? '1 Beleg' : n + ' Belege')
}
