/** Der Dialog „Preise konfigurieren“ der Übersicht „Kosten“ (kosten/08). */
export const costPrices = {
  title: 'Preise konfigurieren',
  intro: 'US-Dollar je Million Tokens. Eigene Werte gelten nur auf diesem Rechner.',
  /** Stand und Quelle der eingebauten Tabelle; der Link folgt. */
  builtIn: (asOf: string) => `Eingebaute Tabelle vom ${asOf}, Quelle:`,
  source: 'Preisseite von Anthropic',
  legend: 'Hervorgehoben: eigener Wert, abweichend von der eingebauten Tabelle.',
  invalidFile: 'prices.json war ganz oder teilweise ungültig. Für diese Einträge gelten die eingebauten Preise.',
  loading: 'Preise werden gelesen …',
  columns: {
    model: 'Modell',
    input: 'Eingabe',
    output: 'Ausgabe',
    cacheWrite5m: 'Cache schreiben (5 min)',
    cacheWrite1h: 'Cache schreiben (1 h)',
    cacheRead: 'Cache lesen',
    actions: 'Aktion'
  },
  /** Der Name eines Felds für Screenreader. */
  field: (model: string, kind: string) => `${model}, ${kind}, US-Dollar je Million Tokens`,
  /** Der Hinweis am Feld: der eingebaute Wert. */
  builtInValue: (value: string) => `Eingebaut: ${value}`,
  noBuiltInValue: 'Kein eingebauter Preis',
  row: {
    own: 'eigene Werte',
    unknown: 'Preis unbekannt',
    noBuiltIn: 'kein eingebauter Preis'
  },
  reset: 'Eingebaute Werte',
  resetModel: (model: string) => `Eingebaute Werte für ${model}`,
  wrongNumbers: (count: number) =>
    `${count === 1 ? '1 Feld enthält' : `${count} Felder enthalten`} keine gültige Zahl. Erlaubt sind Zahlen ab 0, etwa 3 oder 0,30.`,
  partial: (models: string) => `Für ${models} fehlen Werte. Trage alle fünf ein oder lass die Zeile leer.`,
  cancel: 'Abbrechen',
  apply: 'Übernehmen',
  applying: 'Wird übernommen …',
  close: 'Dialog schließen',
  saved: 'Eigene Preise übernommen. Sie gelten nur auf diesem Rechner.',
  failed: {
    invalid: 'Die Preise ließen sich so nicht speichern. Prüfe die Zeilen und versuche es erneut.',
    newer: 'prices.json stammt von einer neueren Fassung von Minimap und bleibt unverändert.',
    io: 'prices.json ließ sich nicht schreiben. Prüfe die Rechte am Benutzerdatenordner.',
    unreachable: 'Die Preise ließen sich nicht übernehmen. Versuche es erneut.'
  }
}

export type CostPricesMessages = typeof costPrices
