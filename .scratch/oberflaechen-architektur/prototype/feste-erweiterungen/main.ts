// Clickdummy für G4 des Plans „App-Rahmen als reine Hülle“: Einstellungen › Erweiterungen mit den festen Kernbereichen
// als Zeilen (Entscheidungen 8 und 25). `npm run clickdummy -- oberflaechen-architektur/feste-erweiterungen`.
// Zustände `#heute`, `#zeilen`, `#gruppe`, `#eingeklappt`; Randfall `#fehlgeschlagen`; Lastdaten `#last`;
// `lang=en`, `&panel`.
// Komponenten nur über `root`, siehe scripts/clickdummy/kit.ts.
import { mountClickdummy } from '@clickdummy/kit'

await mountClickdummy({
  root: () => import('./Erweiterungen.vue'),
  states: {
    heute: 'Heute: feste Kernteile in einer Zeile',
    zeilen: 'Entscheidung 8: jede feste als Zeile in der Liste',
    gruppe: 'Variante: feste unter „Immer an“',
    eingeklappt: 'Variante: „Immer an“ eingeklappt'
  },
  edgeCases: {
    // Die Daten ändern sich nicht; der Entwurf liest den Schalter und zeigt „Sessions“ als fehlgeschlagen.
    fehlgeschlagen: { label: 'Feste Erweiterung „Sessions“ fehlgeschlagen', data: () => undefined }
  },
  // Dieselben Daten: Der Entwurf hängt bei `#last` zwölf Nutzer-Erweiterungen an.
  loadData: () => undefined,
  host: 'darwin',
  language: 'de',
  hint:
    'Zwischen „Heute“, „Zeilen“, „Gruppe“ und „Eingeklappt“ wechseln und die Länge der Liste vergleichen. ' +
    'Tab geht durch Schalter und Knöpfe; eine feste Zeile hat keinen Schalter. ' +
    'Mit Lastdaten kommen zwölf Nutzer-Erweiterungen dazu.'
})
